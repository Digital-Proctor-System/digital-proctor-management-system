const pool = require("../../config/database");

// Create a semester attempt.
async function createSemesterRecord(data, connection = pool) {
  const {
    intakeStudentId,
    semesterNumber,
    attemptType,
    attemptNumber = 1,
    commencementDate = null,
    completionDate = null,
    remarks = null,
    cgpa = null,
  } = data;

  const [result] = await connection.execute(
    `INSERT INTO student_semester_records (
        intake_student_id,
        semester_number,
        attempt_type,
        attempt_number,
        commencement_date,
        completion_date,
        remarks,
        cgpa
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      intakeStudentId,
      semesterNumber,
      attemptType,
      attemptNumber,
      commencementDate,
      completionDate,
      remarks,
      cgpa,
    ]
  );

  return result.insertId;
}

// Update an existing semester attempt.
async function updateSemesterRecord(semesterRecordId, data) {
  const {
    commencementDate,
    completionDate,
    remarks,
    cgpa,
  } = data;

  const [result] = await pool.execute(
    `UPDATE student_semester_records
     SET
        commencement_date = ?,
        completion_date = ?,
        remarks = ?,
        cgpa = ?
     WHERE semester_record_id = ?`,
    [
      commencementDate ?? null,
      completionDate ?? null,
      remarks ?? null,
      cgpa ?? null,
      semesterRecordId,
    ]
  );

  return result.affectedRows > 0;
}

module.exports = {
  createSemesterRecord,
  updateSemesterRecord,
};
