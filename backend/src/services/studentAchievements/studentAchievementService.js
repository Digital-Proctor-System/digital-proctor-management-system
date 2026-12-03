const pool = require("../../config/database");

// Submit an achievement for the logged-in student.
async function createAchievement(userId, achievementData) {
  const {
    achievementTitle,
    achievementCategory,
    semesterNumber,
    description,
    achievementDate,
    issuingOrganization,
    attachmentPath,
  } = achievementData;

  const semester = Number(semesterNumber);

  if (
    !Number.isInteger(semester) ||
    semester < 1 ||
    semester > 8
  ) {
    throw new Error("Semester number must be between 1 and 8.");
  }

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
    `INSERT INTO student_achievements (
       intake_student_id,
       semester_number,
       achievement_title,
       achievement_category,
       description,
       achievement_date,
       issuing_organization,
       attachment_path
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      intakeStudentId,
      semester,
      achievementTitle,
      achievementCategory,
      description,
      achievementDate || null,
      issuingOrganization || null,
      attachmentPath || null,
    ]
  );

  return {
    achievementId: result.insertId,
    semesterNumber: semester,
    achievementTitle,
    achievementCategory,
    verificationStatus: "pending",
  };
}

// Retrieve achievements belonging to the logged-in student.
async function getMyAchievements(userId) {
  const [rows] = await pool.execute(
    `SELECT
       achievement_id,
       semester_number,
       achievement_title,
       achievement_category,
       description,
       achievement_date,
       issuing_organization,
       attachment_path,
       verification_status,
       proctor_feedback,
       verified_at,
       created_at
     FROM student_achievements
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

// Retrieve achievements submitted by students in an assigned group.
async function getGroupAchievements(proctorId, groupId) {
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
       sa.achievement_id,
       sa.intake_student_id,
       s.usn,
       s.full_name,
       sa.semester_number,
       sa.achievement_title,
       sa.achievement_category,
       sa.description,
       sa.achievement_date,
       sa.issuing_organization,
       sa.attachment_path,
       sa.verification_status,
       sa.proctor_feedback,
       sa.created_at
     FROM student_achievements sa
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

// Verify or reject a student's achievement.
async function reviewAchievement({
  achievementId,
  proctorId,
  groupId,
  verificationStatus,
  proctorFeedback,
}) {
  if (!["verified", "rejected"].includes(verificationStatus)) {
    throw new Error("Invalid achievement verification status.");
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
    `UPDATE student_achievements sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     SET
       sa.verification_status = ?,
       sa.proctor_feedback = ?,
       sa.verified_by_proctor_id = ?,
       sa.verified_at = CURRENT_TIMESTAMP
     WHERE sa.achievement_id = ?
       AND gm.group_id = ?
       AND gm.end_date IS NULL
       AND sa.verification_status = 'pending'`,
    [
      verificationStatus,
      proctorFeedback || null,
      proctorId,
      achievementId,
      groupId,
    ]
  );

  if (result.affectedRows === 0) {
    throw new Error(
      "Achievement not found, not assigned to your group, or already reviewed."
    );
  }

  return {
    achievementId,
    verificationStatus,
    proctorFeedback: proctorFeedback || null,
  };
}

// Retrieve an achievement certificate belonging to the logged-in student.
async function getStudentAchievementAttachment(userId, achievementId) {
  const [rows] = await pool.execute(
    `SELECT sa.attachment_path
     FROM student_achievements sa
     INNER JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     WHERE s.user_id = ?
       AND sa.achievement_id = ?
       AND sa.attachment_path IS NOT NULL
     LIMIT 1`,
    [userId, achievementId]
  );

  return rows[0] || null;
}

// Retrieve a certificate belonging to a student in the Proctor's assigned group.
async function getGroupAchievementAttachment(
  proctorId,
  groupId,
  achievementId
) {
  const [rows] = await pool.execute(
    `SELECT sa.attachment_path
     FROM student_achievements sa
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
       AND sa.achievement_id = ?
       AND sa.attachment_path IS NOT NULL
     LIMIT 1`,
    [proctorId, groupId, achievementId]
  );

  return rows[0] || null;
}

module.exports = {
  createAchievement,
  getMyAchievements,
  getGroupAchievements,
  reviewAchievement,
  getStudentAchievementAttachment,
  getGroupAchievementAttachment,
};