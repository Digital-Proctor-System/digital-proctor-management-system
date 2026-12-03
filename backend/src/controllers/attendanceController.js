const pool = require("../config/database");

const {
  readAttendanceSpreadsheet,
} = require("../services/attendance/attendanceSpreadsheetReader");

const {
  uploadAttendance,
} = require("../services/attendance/attendanceUploadService");

const {
  getStudentAttendance,
  getGroupAttendance,
} = require("../services/attendance/attendanceRetrievalService");

const {
  getStudentIdByUserId,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");
const {
  sendAttendanceEmailNotifications,
} = require("../services/attendance/attendanceEmailNotificationService");

// Admin confirms and uploads attendance from the Excel spreadsheet.
async function uploadAttendanceRecords(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload an Excel file.",
      });
    }

    const {
      registrationYear,
      uploadScope,
      section,
    } = req.body;

    if (!registrationYear) {
      return res.status(400).json({
        message: "Please select a registration year.",
      });
    }

    if (!["all_sections", "specific_section"].includes(uploadScope)) {
      return res.status(400).json({
        message: "Please select All Sections or Specific Section.",
      });
    }

    if (uploadScope === "specific_section" && !section) {
      return res.status(400).json({
        message: "Please select a section.",
      });
    }

    // Parse the uploaded Excel spreadsheet again during final upload.
    const parsed = readAttendanceSpreadsheet(req.file.buffer);

    // Validate the selected section when uploading one section.
    let selectedSection = null;

    if (uploadScope === "specific_section") {
      selectedSection = section.trim().toUpperCase();

      if (
        parsed.sheets.length !== 1 ||
        parsed.sheets[0].section !== selectedSection
      ) {
        return res.status(400).json({
          message: `The uploaded spreadsheet must contain only Section ${selectedSection}.`,
        });
      }
    }

    // Find the intake using the selected registration year.
    const [intakes] = await pool.execute(
      `SELECT intake_id
       FROM intakes
       WHERE academic_year = ?
         AND status = 'finalized'
       LIMIT 1`,
      [registrationYear]
    );

    if (intakes.length === 0) {
      return res.status(404).json({
        message: `No finalized intake found for registration year ${registrationYear}.`,
      });
    }

    // Find the admin profile.
    const [admins] = await pool.execute(
      `SELECT admin_id
       FROM admins
       WHERE user_id = ?
       LIMIT 1`,
      [req.user.userId]
    );

    if (admins.length === 0) {
      return res.status(404).json({
        message: "Admin profile not found.",
      });
    }

    // Validate attendance figures before saving anything.
    for (const record of parsed.records) {
      for (const subject of record.subjects) {
        const conducted = subject.classesConducted;
        const attended = subject.classesAttended;

        if (
          conducted == null ||
          attended == null ||
          String(conducted).trim() === "" ||
          String(attended).trim() === "" ||
          !Number.isFinite(Number(conducted)) ||
          !Number.isFinite(Number(attended)) ||
          Number(conducted) < 0 ||
          Number(attended) < 0 ||
          Number(attended) > Number(conducted)
        ) {
          throw new Error(
            `Invalid or missing attendance figures for ${record.usn}, subject ${subject.subjectCode}.`
          );
        }
      }
    }

    // Save the attendance records.
    const result = await uploadAttendance({
      intakeId: intakes[0].intake_id,
      section: selectedSection,
      adminId: admins[0].admin_id,
      semesterNumber: parsed.semesterNumber,
      attendanceAsOnDate: parsed.attendanceAsOnDate,
      records: parsed.records,
    });

    // Send parent notifications after the attendance upload commits.
    // Email failures must not affect the successful attendance upload.
    let notificationResult = null;

    try {
      notificationResult = await sendAttendanceEmailNotifications(
        result.uploadId
      );
    } catch (notificationError) {
      console.error(
        "Attendance email notification processing failed:",
        notificationError
      );
    }

    return res.status(201).json({
      message: "Attendance uploaded successfully.",
      result,
      notifications: notificationResult,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}


async function previewAttendanceUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload an Excel file.",
      });
    }

    const {
      registrationYear,
      uploadScope,
      section,
    } = req.body;

    if (!registrationYear) {
      return res.status(400).json({
        message: "Please select a registration year.",
      });
    }

    if (!["all_sections", "specific_section"].includes(uploadScope)) {
      return res.status(400).json({
        message: "Please select All Sections or Specific Section.",
      });
    }

    if (uploadScope === "specific_section" && !section) {
      return res.status(400).json({
        message: "Please select a section.",
      });
    }

    const parsed = readAttendanceSpreadsheet(req.file.buffer);

    const [intakes] = await pool.execute(
      `SELECT intake_id
       FROM intakes
       WHERE academic_year = ?
         AND status = 'finalized'
       LIMIT 1`,
      [registrationYear]
    );

    if (intakes.length === 0) {
      return res.status(404).json({
        message: `No finalized intake found for registration year ${registrationYear}.`,
      });
    }

    const intakeId = intakes[0].intake_id;

    let selectedSection = null;

    if (uploadScope === "specific_section") {
      selectedSection = section.trim().toUpperCase();

      if (
        parsed.sheets.length !== 1 ||
        parsed.sheets[0].section !== selectedSection
      ) {
        return res.status(400).json({
          message: `The uploaded spreadsheet must contain only Section ${selectedSection}.`,
        });
      }
    }

    const validationErrors = [];

    for (const record of parsed.records) {
      const studentSection = selectedSection || record.section;

      // Validate attendance figures.
      for (const subject of record.subjects) {
        const conducted = subject.classesConducted;
        const attended = subject.classesAttended;

        if (
          conducted == null ||
          attended == null ||
          String(conducted).trim() === "" ||
          String(attended).trim() === "" ||
          !Number.isFinite(Number(conducted)) ||
          !Number.isFinite(Number(attended)) ||
          Number(conducted) < 0 ||
          Number(attended) < 0 ||
          Number(attended) > Number(conducted)
        ) {
          validationErrors.push(
            `Invalid or missing attendance figures for ${record.usn}, subject ${subject.subjectCode}.`
          );
        }
      }

      // Check whether the student belongs to the selected registration year and section.
      const [students] = await pool.execute(
        `SELECT ist.intake_student_id
         FROM intake_students ist
         JOIN students s ON s.student_id = ist.student_id
         WHERE ist.intake_id = ?
           AND ist.section = ?
           AND s.usn = ?
         LIMIT 1`,
        [intakeId, studentSection, record.usn]
      );

      if (students.length === 0) {
        validationErrors.push(
          `Student ${record.usn} was not found in registration year ${registrationYear}, Section ${studentSection}.`
        );

        continue;
      }

      const intakeStudentId = students[0].intake_student_id;

      // Check whether the student has an active attempt for this semester.
      const [semesterRecords] = await pool.execute(
        `SELECT semester_record_id
         FROM student_semester_records
         WHERE intake_student_id = ?
           AND semester_number = ?
           AND completion_date IS NULL
         ORDER BY attempt_number DESC
         LIMIT 1`,
        [intakeStudentId, parsed.semesterNumber]
      );

      if (semesterRecords.length === 0) {
        validationErrors.push(
          `No active Semester ${parsed.semesterNumber} attempt found for student ${record.usn}.`
        );
      }
    }

    return res.status(200).json({
      message: "Attendance spreadsheet preview generated successfully.",
      preview: {
        registrationYear,
        academicYear: parsed.academicYear,
        semesterNumber: parsed.semesterNumber,
        attendanceAsOnDate: parsed.attendanceAsOnDate,
        sections: parsed.sheets.map((sheet) => ({
          section: sheet.section,
          studentCount: sheet.records.length,
          subjects: sheet.subjects,
        })),
        totalStudents: parsed.records.length,
        records: parsed.records,
        validationErrors,
        canUpload: validationErrors.length === 0,
      },
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views attendance for their current semester and active attempt.
async function getMyCurrentAttendance(req, res) {
  try {
    const studentId = await getStudentIdByUserId(req.user.userId);

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
      });
    }

    // Identify the Student's active intake, group and current semester.
    const [records] = await pool.execute(
      `SELECT
         ist.intake_student_id,
         gm.group_id,
         ssp.current_semester_number,
         ssr.semester_record_id,
         ssr.attempt_type,
         ssr.attempt_number
       FROM intake_students ist
       INNER JOIN group_memberships gm
         ON gm.student_id = ist.student_id
         AND gm.end_date IS NULL
       INNER JOIN proctor_groups pg
         ON pg.group_id = gm.group_id
         AND pg.intake_id = ist.intake_id
         AND pg.section = ist.section
       LEFT JOIN student_semester_progression ssp
         ON ssp.intake_student_id = ist.intake_student_id
       LEFT JOIN student_semester_records ssr
         ON ssr.semester_record_id = (
           SELECT active_ssr.semester_record_id
           FROM student_semester_records active_ssr
           WHERE active_ssr.intake_student_id = ist.intake_student_id
             AND active_ssr.semester_number = ssp.current_semester_number
             AND active_ssr.completion_date IS NULL
           ORDER BY active_ssr.attempt_number DESC
           LIMIT 1
         )
       WHERE ist.student_id = ?
       LIMIT 1`,
      [studentId]
    );

    if (records.length === 0 || !records[0].current_semester_number) {
      return res.status(404).json({
        message: "No active group or current semester found.",
      });
    }

    const currentRecord = records[0];

    if (!currentRecord.semester_record_id) {
      return res.status(404).json({
        message: "Current semester record not found.",
      });
    }

    // Reuse the existing attendance retrieval service.
    const attendance = await getStudentAttendance(
      currentRecord.semester_record_id
    );

    return res.status(200).json({
      semesterNumber: currentRecord.current_semester_number,
      semesterRecordId: currentRecord.semester_record_id,
      attemptType: currentRecord.attempt_type,
      attemptNumber: currentRecord.attempt_number,
      attendance,
    });
  } catch (error) {
    console.error("Get current student attendance error:", error);

    return res.status(500).json({
      message: "Unable to retrieve current attendance.",
    });
  }
}

// Student views attendance for a selected semester attempt.
async function getMyAttendance(req, res) {
  try {
    const studentId = await getStudentIdByUserId(
      req.user.userId
    );

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
      });
    }

    const semesterRecordId = req.params.semesterRecordId;

    const [records] = await pool.execute(
      `SELECT ssr.semester_record_id
       FROM student_semester_records ssr
       JOIN intake_students ist
         ON ist.intake_student_id = ssr.intake_student_id
       WHERE ssr.semester_record_id = ?
         AND ist.student_id = ?
       LIMIT 1`,
      [semesterRecordId, studentId]
    );

    if (records.length === 0) {
      return res.status(404).json({
        message: "Semester record not found.",
      });
    }

    const attendance = await getStudentAttendance(
      semesterRecordId
    );

    return res.status(200).json({ attendance });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views attendance for their allocated group.
async function getProctorGroupAttendance(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(
      req.user.userId
    );

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const { groupId, semesterNumber } = req.params;

    const [assignments] = await pool.execute(
      `SELECT assignment_id
       FROM proctor_group_assignments
       WHERE proctor_id = ?
         AND group_id = ?
         AND end_date IS NULL
         AND start_date <= CURRENT_DATE
       LIMIT 1`,
      [proctorId, groupId]
    );

    if (assignments.length === 0) {
      return res.status(403).json({
        message: "You are not assigned to this Proctor group.",
      });
    }

    const attendance = await getGroupAttendance(
      groupId,
      semesterNumber
    );

    const alerts = attendance.filter(
      (record) =>
        record.attendance_percentage !== null &&
        Number(record.attendance_percentage) < 75
    );

    return res.status(200).json({
      attendance,
      alerts,
    });
    
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  previewAttendanceUpload,
  uploadAttendanceRecords,
  getMyAttendance,
  getMyCurrentAttendance,
  getProctorGroupAttendance,
};
