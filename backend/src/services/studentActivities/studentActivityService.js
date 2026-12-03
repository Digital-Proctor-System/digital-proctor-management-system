const pool = require("../../config/database");

// Submit an activity for the logged-in student.
async function createActivity(userId, activityData) {
  const {
    activityTitle,
    activityCategory,
    description,
    activityDate,
    organizationName,
    eventType,
    eventLevel,
    certificationPosition,
    attachmentPath,
  } = activityData;

  const [studentRows] = await pool.execute(
    `SELECT ist.intake_student_id
    FROM students s
    INNER JOIN group_memberships gm
      ON gm.student_id = s.student_id
      AND gm.end_date IS NULL
    INNER JOIN proctor_groups pg
      ON pg.group_id = gm.group_id
    INNER JOIN intake_students ist
      ON ist.student_id = s.student_id
      AND ist.intake_id = pg.intake_id
      AND ist.section = pg.section
    WHERE s.user_id = ?
    ORDER BY gm.start_date DESC, gm.group_id DESC
    LIMIT 1`,
    [userId]
  );

  if (studentRows.length === 0) {
    throw new Error("Student record not found.");
  }

  const intakeStudentId = studentRows[0].intake_student_id;

  const [result] = await pool.execute(
    `INSERT INTO student_activities (
       intake_student_id,
       activity_title,
       activity_category,
       description,
       activity_date,
       organization_name,
       event_type,
       event_level,
       certification_position,
       attachment_path
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      intakeStudentId,
      activityTitle,
      activityCategory,
      description,
      activityDate || null,
      organizationName || null,
      eventType || null,
      eventLevel || null,
      certificationPosition || null,
      attachmentPath || null,
    ]
  );

  return {
    activityId: result.insertId,
    activityTitle,
    activityCategory,
    eventType: eventType || null,
    eventLevel: eventLevel || null,
    certificationPosition: certificationPosition || null,
    verificationStatus: "pending",
  };
}

// Retrieve activities belonging to the logged-in student.
async function getMyActivities(userId) {
  const [rows] = await pool.execute(
    `SELECT
       activity_id,
       activity_title,
       activity_category,
       description,
       activity_date,
       organization_name,
       event_type,
       event_level,
       certification_position,
       attachment_path,
       verification_status,
       proctor_feedback,
       verified_at,
       created_at
     FROM student_activities
     WHERE intake_student_id IN (
       SELECT ist.intake_student_id
       FROM students s
       INNER JOIN intake_students ist
         ON ist.student_id = s.student_id
       WHERE s.user_id = ?
     )
     ORDER BY created_at DESC`,
    [userId]
  );

  return rows;
}

// Retrieve activities submitted by students in an assigned group.
async function getGroupActivities(proctorId, groupId) {
  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE proctor_id = ?
       AND group_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [proctorId, groupId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this group.");
  }

  const [rows] = await pool.execute(
    `SELECT
       sa.activity_id,
       sa.intake_student_id,
       s.usn,
       s.full_name,
       sa.activity_title,
       sa.activity_category,
       sa.description,
       sa.activity_date,
       sa.organization_name,
       sa.event_type,
       sa.event_level,
       sa.certification_position,
       sa.attachment_path,
       sa.verification_status,
       sa.proctor_feedback,
       sa.created_at
     FROM student_activities sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY sa.created_at DESC`,
    [groupId]
  );

  return rows;
}

// Verify or reject a student's activity.
async function reviewActivity({
  activityId,
  proctorId,
  groupId,
  verificationStatus,
  proctorFeedback,
}) {
  if (!["verified", "rejected"].includes(verificationStatus)) {
    throw new Error("Invalid activity verification status.");
  }

  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE proctor_id = ?
       AND group_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [proctorId, groupId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this group.");
  }

  const [result] = await pool.execute(
    `UPDATE student_activities sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     SET
       sa.verification_status = ?,
       sa.proctor_feedback = ?,
       sa.verified_by_proctor_id = ?,
       sa.verified_at = CURRENT_TIMESTAMP
     WHERE sa.activity_id = ?
       AND gm.group_id = ?
       AND gm.end_date IS NULL
       AND sa.verification_status = 'pending'`,
    [
      verificationStatus,
      proctorFeedback || null,
      proctorId,
      activityId,
      groupId,
    ]
  );

  if (result.affectedRows === 0) {
    throw new Error(
      "Activity not found, not assigned to your group, or already reviewed."
    );
  }

  return {
    activityId,
    verificationStatus,
    proctorFeedback: proctorFeedback || null,
  };
}

// Retrieve an attachment belonging to the logged-in student.
async function getStudentActivityAttachment(userId, activityId) {
  const [rows] = await pool.execute(
    `SELECT sa.attachment_path
     FROM student_activities sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     WHERE s.user_id = ?
       AND sa.activity_id = ?
       AND sa.attachment_path IS NOT NULL
     LIMIT 1`,
    [userId, activityId]
  );

  return rows[0] || null;
}

// Retrieve an attachment belonging to a student in the
// Proctor's assigned group.
async function getGroupActivityAttachment(
  proctorId,
  groupId,
  activityId
) {
  const [rows] = await pool.execute(
    `SELECT sa.attachment_path
     FROM student_activities sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     INNER JOIN proctor_group_assignments pga
       ON pga.group_id = gm.group_id
     WHERE pga.proctor_id = ?
       AND pga.group_id = ?
       AND pga.end_date IS NULL
       AND gm.end_date IS NULL
       AND sa.activity_id = ?
       AND sa.attachment_path IS NOT NULL
     LIMIT 1`,
    [proctorId, groupId, activityId]
  );

  return rows[0] || null;
}

module.exports = {
  createActivity,
  getMyActivities,
  getGroupActivities,
  reviewActivity,
  getStudentActivityAttachment,
  getGroupActivityAttachment,
};