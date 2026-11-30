
const pool = require("../../config/database");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Transfer responsibility for an existing group to another Proctor.
async function handoverProctor({
  academicYear,
  groupId,
  newProctorId,
  handoverReason,
  adminUserId,
}) {
  if (
    !academicYear ||
    !groupId ||
    !newProctorId ||
    !handoverReason?.trim()
  ) {
    throw createError(
      "Academic year, group, replacement Proctor, and handover reason are required."
    );
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Find and lock the finalized intake.
    const [intakes] = await connection.execute(
      `SELECT intake_id, status
       FROM intakes
       WHERE academic_year = ?
       FOR UPDATE`,
      [academicYear]
    );

    if (intakes.length === 0) {
      throw createError("Academic year intake was not found.", 404);
    }

    const intake = intakes[0];

    if (intake.status !== "finalized") {
      throw createError(
        "Proctor handover is available only for finalized intakes."
      );
    }

    // Verify the Admin.
    const [admins] = await connection.execute(
      `SELECT admin_id
       FROM admins
       WHERE user_id = ?`,
      [adminUserId]
    );

    if (admins.length === 0) {
      throw createError("Admin account was not found.", 403);
    }

    const adminId = admins[0].admin_id;

    // Find and lock the selected group.
    const [groups] = await connection.execute(
      `SELECT group_id, group_name, section
       FROM proctor_groups
       WHERE group_id = ?
         AND intake_id = ?
       FOR UPDATE`,
      [groupId, intake.intake_id]
    );

    if (groups.length === 0) {
      throw createError(
        "The selected group does not belong to this academic year.",
        404
      );
    }

    // Find the current Proctor assignment.
    const [assignments] = await connection.execute(
      `SELECT assignment_id, proctor_id
       FROM proctor_group_assignments
       WHERE group_id = ?
         AND end_date IS NULL
       FOR UPDATE`,
      [groupId]
    );

    if (assignments.length !== 1) {
      throw createError(
        "The group does not have exactly one current Proctor assignment."
      );
    }

    const currentAssignment = assignments[0];

    if (
      String(currentAssignment.proctor_id) === String(newProctorId)
    ) {
      throw createError(
        "The selected Proctor is already assigned to this group."
      );
    }

    // Verify that the replacement Proctor is active.
    const [newProctors] = await connection.execute(
      `SELECT p.proctor_id
       FROM proctors p
       INNER JOIN users u ON u.user_id = p.user_id
       WHERE p.proctor_id = ?
         AND u.role = 'proctor'
         AND u.account_status = 'active'
       FOR UPDATE`,
      [newProctorId]
    );

    if (newProctors.length === 0) {
      throw createError(
        "The selected replacement Proctor is unavailable or inactive."
      );
    }

    // A Proctor can have only one group in this registration year.
    const [existingAssignments] = await connection.execute(
      `SELECT pga.assignment_id
       FROM proctor_group_assignments pga
       INNER JOIN proctor_groups pg
         ON pg.group_id = pga.group_id
       WHERE pg.intake_id = ?
         AND pga.proctor_id = ?
         AND pga.end_date IS NULL
       FOR UPDATE`,
      [intake.intake_id, newProctorId]
    );

    if (existingAssignments.length > 0) {
      throw createError(
        "The replacement Proctor is already assigned to another group in this academic year."
      );
    }

    // Close the previous assignment and preserve its history.
    await connection.execute(
      `UPDATE proctor_group_assignments
       SET end_date = CURRENT_DATE,
           handover_reason = ?
       WHERE assignment_id = ?`,
      [handoverReason.trim(), currentAssignment.assignment_id]
    );

    // Create the replacement assignment.
    await connection.execute(
      `INSERT INTO proctor_group_assignments
         (group_id, proctor_id, start_date, authorized_by_admin_id)
       VALUES (?, ?, CURRENT_DATE, ?)`,
      [groupId, newProctorId, adminId]
    );

    await connection.commit();

    return {
      message: "Proctor handover completed successfully.",
      academicYear,
      groupId,
      groupName: groups[0].group_name,
      section: groups[0].section,
      previousProctorId: currentAssignment.proctor_id,
      newProctorId,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  handoverProctor,
};
