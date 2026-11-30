const pool = require("../../config/database");

// Add a subject to a semester attempt.
async function createSemesterSubject(data, connection = pool) {
  const {
    semesterRecordId,
    subjectCode,
    subjectName = null,
    remarks = null,
  } = data;

  const [result] = await connection.execute(
    `INSERT INTO student_semester_subjects (
        semester_record_id,
        subject_code,
        subject_name,
        remarks
     )
     VALUES (?, ?, ?, ?)`,
    [semesterRecordId, subjectCode, subjectName, remarks]
  );

  return result.insertId;
}

// Update an existing subject.
async function updateSemesterSubject(semesterSubjectId, data) {
  const {
    subjectCode,
    subjectName,
    remarks,
  } = data;

  const [result] = await pool.execute(
    `UPDATE student_semester_subjects
     SET
        subject_code = ?,
        subject_name = ?,
        remarks = ?
     WHERE semester_subject_id = ?`,
    [
      subjectCode,
      subjectName ?? null,
      remarks ?? null,
      semesterSubjectId,
    ]
  );

  return result.affectedRows > 0;
}

module.exports = {
  createSemesterSubject,
  updateSemesterSubject,
};
