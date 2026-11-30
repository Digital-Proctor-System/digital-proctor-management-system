const pool = require("../../config/database");

// Initialize semester progression for one student.
async function initializeStudentProgression(
  intakeStudentId,
  connection = pool
) {
  const [result] = await connection.execute(
    `INSERT IGNORE INTO student_semester_progression
      (intake_student_id, current_semester_number)
     VALUES (?, 3)`,
    [intakeStudentId]
  );

  return result.insertId;
}

// Initialize progression records for all students in an intake.
async function initializeIntakeProgression(
  intakeId,
  connection = pool
) {
  const [result] = await connection.execute(
    `INSERT IGNORE INTO student_semester_progression
      (intake_student_id, current_semester_number)
     SELECT intake_student_id, 3
     FROM intake_students
     WHERE intake_id = ?`,
    [intakeId]
  );

  return result.affectedRows;
}

// Get a student's current semester.
async function getCurrentSemester(intakeStudentId) {
  const [rows] = await pool.execute(
    `SELECT
        intake_student_id,
        current_semester_number,
        updated_at
     FROM student_semester_progression
     WHERE intake_student_id = ?`,
    [intakeStudentId]
  );

  return rows[0] || null;
}

// Update a student's current semester.
async function updateCurrentSemester(
  intakeStudentId,
  semesterNumber,
  connection = pool
) {
  const [result] = await connection.execute(
    `UPDATE student_semester_progression
     SET current_semester_number = ?
     WHERE intake_student_id = ?`,
    [semesterNumber, intakeStudentId]
  );

  return result.affectedRows > 0;
}

module.exports = {
  initializeStudentProgression,
  initializeIntakeProgression,
  getCurrentSemester,
  updateCurrentSemester,
};
