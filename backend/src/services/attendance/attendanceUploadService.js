const pool = require("../../config/database");

async function uploadAttendance({
  intakeId,
  section,
  adminId,
  semesterNumber,
  attendanceAsOnDate,
  records,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [uploadResult] = await connection.query(
      `INSERT INTO attendance_uploads
       (intake_id, section, attendance_as_on_date, uploaded_by_admin_id)
       VALUES (?, ?, ?, ?)`,
      [intakeId, section || null, attendanceAsOnDate, adminId]
    );

    const uploadId = uploadResult.insertId;

    for (const record of records) {
      const studentSection = section || record.section;

      if (!studentSection) {
        throw new Error(
          `Section is missing for student ${record.usn}.`
        );
      }

      const [students] = await connection.query(
        `SELECT ist.intake_student_id
         FROM intake_students ist
         JOIN students s ON s.student_id = ist.student_id
         WHERE ist.intake_id = ?
           AND ist.section = ?
           AND s.usn = ?`,
        [intakeId, studentSection, record.usn]
      );

      if (students.length === 0) {
        throw new Error(
          `Student ${record.usn} was not found in the selected academic year and section.`
        );
      }

      const intakeStudentId = students[0].intake_student_id;

      // Find the student's current attempt for this semester.
      const [semesterRecords] = await connection.query(
        `SELECT semester_record_id
         FROM student_semester_records
         WHERE intake_student_id = ?
           AND semester_number = ?
           AND completion_date IS NULL
         ORDER BY attempt_number DESC
         LIMIT 1`,
        [intakeStudentId, semesterNumber]
      );

      if (semesterRecords.length === 0) {
        throw new Error(
          `No active Semester ${semesterNumber} attempt found for student ${record.usn}.`
        );
      }

      const semesterRecordId =
        semesterRecords[0].semester_record_id;

      for (const subject of record.subjects) {
        if (
          subject.classesConducted < 0 ||
          subject.classesAttended < 0 ||
          subject.classesAttended > subject.classesConducted
        ) {
          throw new Error(
            `Invalid attendance figures for ${record.usn}, subject ${subject.subjectCode}.`
          );
        }

        await connection.query(
          `INSERT INTO student_attendance
           (
             intake_student_id,
             semester_record_id,
             semester_number,
             subject_code,
             subject_name,
             classes_conducted,
             classes_attended,
             attendance_as_on_date,
             last_upload_id
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             subject_name = VALUES(subject_name),
             classes_conducted = VALUES(classes_conducted),
             classes_attended = VALUES(classes_attended),
             attendance_as_on_date = VALUES(attendance_as_on_date),
             last_upload_id = VALUES(last_upload_id)`,
          [
            intakeStudentId,
            semesterRecordId,
            semesterNumber,
            subject.subjectCode,
            subject.subjectName || null,
            subject.classesConducted,
            subject.classesAttended,
            attendanceAsOnDate,
            uploadId,
          ]
        );
      }
    }

    await connection.commit();

    return {
      uploadId,
      studentsProcessed: records.length,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  uploadAttendance,
};
