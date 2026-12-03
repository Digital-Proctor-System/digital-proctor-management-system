
const pool = require("../../config/database");

// Retrieve all semester attempts and their associated academic details.
async function getStudentAcademicDetails(studentId) {
  const [rows] = await pool.execute(
    `SELECT
        sr.semester_record_id,
        sr.intake_student_id,
        ist.intake_id,
        i.academic_year,
        ist.section,
        sr.semester_number,
        sr.attempt_type,
        sr.attempt_number,
        sr.commencement_date,
        sr.completion_date,
        sr.remarks AS semester_remarks,
        sr.cgpa,

        ss.semester_subject_id,
        ss.subject_code,
        ss.subject_name,
        ss.remarks AS subject_remarks,

        asa.ia1_marks,
        asa.ia2_marks,
        asa.ia3_marks,
        asa.final_ia_marks,
        asa.see_marks,

        sa.classes_conducted,
        sa.classes_attended,
        CASE
          WHEN sa.classes_conducted > 0 THEN
            ROUND(
              (sa.classes_attended * 100.0) / sa.classes_conducted,
              2
            )
          ELSE NULL
        END AS attendance_percentage,
        sa.attendance_as_on_date AS attendance_updated_on

     FROM intake_students ist

     INNER JOIN intakes i
        ON i.intake_id = ist.intake_id

     INNER JOIN student_semester_records sr
        ON sr.intake_student_id = ist.intake_student_id

     LEFT JOIN student_semester_subjects ss
        ON ss.semester_record_id = sr.semester_record_id

     LEFT JOIN student_subject_assessments asa
        ON asa.semester_subject_id = ss.semester_subject_id

     LEFT JOIN student_attendance sa
        ON sa.semester_record_id = sr.semester_record_id
        AND sa.intake_student_id = ist.intake_student_id
        AND sa.subject_code = ss.subject_code

     WHERE ist.student_id = ?

     ORDER BY
        ist.intake_id,
        sr.semester_number,
        sr.attempt_number,
        ss.subject_code`,
    [studentId]
  );

  const semesterRecords = new Map();

  for (const row of rows) {
    let semester = semesterRecords.get(row.semester_record_id);

    if (!semester) {
      semester = {
        semesterRecordId: row.semester_record_id,
        intakeStudentId: row.intake_student_id,
        intakeId: row.intake_id,
        academicYear: row.academic_year,
        section: row.section,
        semesterNumber: row.semester_number,
        attemptType: row.attempt_type,
        attemptNumber: row.attempt_number,
        commencementDate: row.commencement_date,
        completionDate: row.completion_date,
        remarks: row.semester_remarks,
        cgpa: row.cgpa,
        subjects: [],
      };

      semesterRecords.set(row.semester_record_id, semester);
    }

    if (row.semester_subject_id !== null) {
      semester.subjects.push({
        semesterSubjectId: row.semester_subject_id,
        subjectCode: row.subject_code,
        subjectName: row.subject_name,
        remarks: row.subject_remarks,

        assessments: {
          ia1Marks: row.ia1_marks,
          ia2Marks: row.ia2_marks,
          ia3Marks: row.ia3_marks,
          finalIaMarks: row.final_ia_marks,
          seeMarks: row.see_marks,
        },

        attendance: {
          classesConducted: row.classes_conducted,
          classesAttended: row.classes_attended,
          attendancePercentage: row.attendance_percentage,
          updatedOn: row.attendance_updated_on,
        },
      });
    }
  }

  return Array.from(semesterRecords.values());
}

module.exports = {
  getStudentAcademicDetails,
};
