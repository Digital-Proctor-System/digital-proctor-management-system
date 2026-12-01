const pool = require("../../config/database");

// Retrieve all marks attempts for a student's selected semester.
async function getStudentSemesterMarks(studentId, semesterNumber) {
  if (
    !Number.isInteger(Number(semesterNumber)) ||
    Number(semesterNumber) < 1 ||
    Number(semesterNumber) > 8
  ) {
    throw new Error("Invalid semester number.");
  }

  const [rows] = await pool.execute(
    `SELECT
        ssr.semester_record_id,
        ssr.semester_number,
        ssr.attempt_type,
        ssr.attempt_number,
        i.academic_year,
        ss.subject_code,
        ss.subject_name,
        a.ia1_marks,
        a.ia1_status,
        a.ia2_marks,
        a.ia2_status,
        a.ia3_marks,
        a.ia3_status,
        a.see_marks,
        a.see_status
     FROM student_semester_records ssr
     JOIN intake_students ist
       ON ist.intake_student_id = ssr.intake_student_id
     JOIN intakes i
       ON i.intake_id = ist.intake_id
     LEFT JOIN student_semester_subjects ss
       ON ss.semester_record_id = ssr.semester_record_id
     LEFT JOIN student_subject_assessments a
       ON a.semester_subject_id = ss.semester_subject_id
     WHERE ist.student_id = ?
       AND ssr.semester_number = ?
     ORDER BY
       i.academic_year,
       ssr.attempt_number,
       ss.subject_code`,
    [studentId, Number(semesterNumber)]
  );

  const recordsMap = new Map();

  for (const row of rows) {
    if (!recordsMap.has(row.semester_record_id)) {
      recordsMap.set(row.semester_record_id, {
        semesterRecordId: row.semester_record_id,
        semesterNumber: row.semester_number,
        academicYear: row.academic_year,
        attemptType: row.attempt_type,
        attemptNumber: row.attempt_number,
        subjects: [],
      });
    }

    if (row.subject_code) {
      recordsMap.get(row.semester_record_id).subjects.push({
        subjectCode: row.subject_code,
        subjectName: row.subject_name,
        IA1: {
          marks: row.ia1_marks,
          status: row.ia1_status,
        },
        IA2: {
          marks: row.ia2_marks,
          status: row.ia2_status,
        },
        IA3: {
          marks: row.ia3_marks,
          status: row.ia3_status,
        },
        SEE: {
          marks: row.see_marks,
          status: row.see_status,
        },
      });
    }
  }

  return Array.from(recordsMap.values());
}

module.exports = {
  getStudentSemesterMarks,
};
