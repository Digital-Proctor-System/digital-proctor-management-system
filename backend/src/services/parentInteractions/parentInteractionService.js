const pool = require("../../config/database");

const VALID_INTERACTION_METHODS = [
  "in_person",
  "phone_call",
  "video_call",
  "other",
];

// Record a parent/guardian interaction for a student.
async function createParentInteraction({
  intakeStudentId,
  proctorId,
  interactionDate,
  interactionMethod,
  parentName,
  discussionDetails,
  parentResponse,
  proctorRemarks,
  followUpNotes,
}) {
  if (!VALID_INTERACTION_METHODS.includes(interactionMethod)) {
    throw new Error("Invalid interaction method.");
  }

  if (!interactionDate || !parentResponse?.trim() || !proctorRemarks?.trim()) {
    throw new Error(
      "Interaction date, parent response, and proctor remarks are required."
    );
  }

  const [membershipRows] = await pool.execute(
    `SELECT gm.group_id
    FROM group_memberships gm
    JOIN intake_students ist
      ON ist.student_id = gm.student_id
    WHERE ist.intake_student_id = ?
      AND gm.end_date IS NULL
    LIMIT 1`,
    [intakeStudentId]
  );

  if (membershipRows.length === 0) {
    throw new Error("Student does not have an active Proctor group.");
  }

  const groupId = membershipRows[0].group_id;

  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE group_id = ?
       AND proctor_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [groupId, proctorId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this student's group.");
  }

  const [result] = await pool.execute(
    `INSERT INTO parent_interactions (
       intake_student_id,
       proctor_id,
       interaction_date,
       interaction_method,
       parent_name,
       discussion_details,
       parent_response,
       proctor_remarks,
       follow_up_notes
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      intakeStudentId,
      proctorId,
      interactionDate,
      interactionMethod,
      parentName || null,
      discussionDetails,
      parentResponse,
      proctorRemarks,
      followUpNotes || null,
    ]
  );

  return {
    interactionId: result.insertId,
    intakeStudentId,
    interactionDate,
    interactionMethod,
    parentName: parentName || null,
    parentResponse,
    proctorRemarks,
  };
}

// Retrieve parent/guardian interaction history for a student.
async function getStudentParentInteractions({
  intakeStudentId,
  proctorId,
}) {
  const [membershipRows] = await pool.execute(
    `SELECT gm.group_id
     FROM group_memberships gm
     JOIN intake_students ist
       ON ist.student_id = gm.student_id
     WHERE ist.intake_student_id = ?
       AND gm.end_date IS NULL
     LIMIT 1`,
    [intakeStudentId]
  );

  if (membershipRows.length === 0) {
    throw new Error("Student does not have an active Proctor group.");
  }

  const groupId = membershipRows[0].group_id;

  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE group_id = ?
       AND proctor_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [groupId, proctorId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this student's group.");
  }

  const [rows] = await pool.execute(
    `SELECT
       parent_interaction_id,
       intake_student_id,
       proctor_id,
       interaction_date,
       interaction_method,
       parent_name,
       discussion_details,
       parent_response,
       proctor_remarks,
       follow_up_notes,
       created_at
     FROM parent_interactions
     WHERE intake_student_id = ?
       AND proctor_id = ?
     ORDER BY interaction_date DESC, created_at DESC`,
    [intakeStudentId, proctorId]
  );

  return rows;
}

module.exports = {
  VALID_INTERACTION_METHODS,
  createParentInteraction,
  getStudentParentInteractions,
};
