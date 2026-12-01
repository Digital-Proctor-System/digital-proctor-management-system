const pool = require("../../config/database");

// Retrieve marks for all active students in a Proctor's group
// for the selected semester.
async function getProctorGroupMarks(groupId, semesterNumber) {
  const [rows] = await pool.execute(
    `SELECT
       ist.intake_student_id,
       s.student_id,
       s.usn,
       s.full_name,
       ist.section,
       ssr.semester_record_id,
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
     FROM group_memberships gm
     JOIN students s
       ON s.student_id = gm.student_id
     JOIN proctor_groups pg
       ON pg.group_id = gm.group_id
     JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = pg.intake_id
     JOIN intakes i
       ON i.intake_id = ist.intake_id
     LEFT JOIN student_semester_records ssr
       ON ssr.semester_record_id = (
         SELECT active_ssr.semester_record_id
         FROM student_semester_records active_ssr
         WHERE active_ssr.intake_student_id = ist.intake_student_id
           AND active_ssr.semester_number = ?
           AND active_ssr.completion_date IS NULL
         ORDER BY active_ssr.attempt_number DESC
         LIMIT 1
       )
     LEFT JOIN student_semester_subjects ss
       ON ss.semester_record_id = ssr.semester_record_id
     LEFT JOIN student_subject_assessments a
       ON a.semester_subject_id = ss.semester_subject_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn, ssr.attempt_number, ss.subject_code`,
    [semesterNumber, groupId]
  );

  const studentsMap = new Map();

  for (const row of rows) {
    if (!studentsMap.has(row.intake_student_id)) {
      studentsMap.set(row.intake_student_id, {
        intakeStudentId: row.intake_student_id,
        studentId: row.student_id,
        usn: row.usn,
        studentName: row.full_name,
        section: row.section,
        academicYear: row.academic_year,
        attempts: [],
      });
    }

    const student = studentsMap.get(row.intake_student_id);

    if (!row.semester_record_id) {
      continue;
    }

    let attempt = student.attempts.find(
      (item) => item.semesterRecordId === row.semester_record_id
    );

    if (!attempt) {
      attempt = {
        semesterRecordId: row.semester_record_id,
        semesterNumber: Number(semesterNumber),
        attemptType: row.attempt_type,
        attemptNumber: row.attempt_number,
        subjects: [],
      };

      student.attempts.push(attempt);
    }

    if (row.subject_code) {
      attempt.subjects.push({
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

  return Array.from(studentsMap.values());
}

module.exports = {
  getProctorGroupMarks,
};
