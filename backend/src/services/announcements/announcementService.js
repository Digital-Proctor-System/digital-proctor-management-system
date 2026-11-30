const pool = require("../../config/database");

// Create an announcement as Admin or Proctor.
async function createAnnouncement(userId, role, announcementData, file) {
  const {
    targetType,
    intakeId,
    academicYear,
    title,
    message,
  } = announcementData;

  if (!title || !message) {
    throw new Error("Title and message are required.");
  }

  if (!["admin", "proctor"].includes(role)) {
    throw new Error("Invalid announcement publisher.");
  }

  let groupId = null;
  let selectedIntakeId = null;

  if (role === "admin") {
    if (!["all_students", "registration_year"].includes(targetType)) {
      throw new Error("Invalid announcement target.");
    }

    if (targetType === "registration_year") {
      if (!intakeId) {
        throw new Error("Please select a registration year.");
      }

      const [intakes] = await pool.query(
        `SELECT intake_id
         FROM intakes
         WHERE intake_id = ?`,
        [intakeId]
      );

      if (intakes.length === 0) {
        throw new Error("Registration year not found.");
      }

      selectedIntakeId = intakeId;
    }
  }

  if (role === "proctor") {
    if (!["all_students", "registration_year"].includes(targetType)) {
      throw new Error("Invalid announcement target.");
    }

    const [proctors] = await pool.query(
      `SELECT proctor_id
       FROM proctors
       WHERE user_id = ?`,
      [userId]
    );

    if (proctors.length === 0) {
      throw new Error("Proctor profile not found.");
    }

    if (targetType === "registration_year") {
      if (!academicYear) {
        throw new Error("Please select a registration year.");
      }

      const [groups] = await pool.query(
        `SELECT pg.group_id
         FROM proctor_group_assignments pga
         INNER JOIN proctor_groups pg
           ON pg.group_id = pga.group_id
         INNER JOIN intakes i
           ON i.intake_id = pg.intake_id
         WHERE pga.proctor_id = ?
           AND i.academic_year = ?
           AND pga.end_date IS NULL`,
        [proctors[0].proctor_id, academicYear]
      );

      if (groups.length === 0) {
        throw new Error(
          "You do not have an assigned group in this registration year."
        );
      }

      groupId = groups[0].group_id;
    }
  }

  const databaseTarget =
    role === "admin"
      ? targetType === "all_students"
        ? "all_students"
        : "registration_year"
      : "proctor_group";

  const attachmentName = file ? file.originalname : null;

  const attachmentPath = file
    ? `uploads/announcements/${file.filename}`
    : null;

  const [result] = await pool.query(
  `INSERT INTO announcements (
    created_by_user_id,
    created_by_role,
    target_type,
    intake_id,
    group_id,
    title,
    message,
    attachment_name,
    attachment_path
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    userId,
    role,
    databaseTarget,
    selectedIntakeId,
    groupId,
    title,
    message,
    attachmentName,
    attachmentPath,
  ]
);

  return {
    announcementId: result.insertId,
    targetType,
    title,
    message,
    attachmentName,
    attachmentPath,
  };
}

// Retrieve announcements intended for the authenticated student.
async function getMyAnnouncements(userId) {
  const [rows] = await pool.query(
    `SELECT DISTINCT
       a.announcement_id,
       a.created_by_role,
       a.target_type,
       a.title,
       a.message,
       a.attachment_name,
       a.attachment_path,
       a.created_at
     FROM announcements a
     INNER JOIN students s
       ON s.user_id = ?
     INNER JOIN intake_students ist
       ON ist.student_id = s.student_id
     LEFT JOIN group_memberships gm
       ON gm.student_id = s.student_id
      AND gm.end_date IS NULL
     WHERE
       a.target_type = 'all_students'

       OR (
         a.target_type = 'registration_year'
         AND a.intake_id = ist.intake_id
       )

       OR (
         a.target_type = 'proctor_group'
         AND (
           a.group_id = gm.group_id

           OR (
             a.group_id IS NULL
             AND EXISTS (
               SELECT 1
               FROM proctor_group_assignments pga
               INNER JOIN proctors p
                 ON p.proctor_id = pga.proctor_id
               WHERE p.user_id = a.created_by_user_id
                 AND pga.group_id = gm.group_id
                 AND pga.end_date IS NULL
             )
           )
         )
       )
     ORDER BY a.created_at DESC`,
    [userId]
  );

  return rows;
}

// Retrieve announcements created by the authenticated Admin or Proctor.
async function getMyCreatedAnnouncements(userId) {
  const [rows] = await pool.query(
    `SELECT
       a.announcement_id,
       a.created_by_role,
       a.target_type,
       a.intake_id,
       i.academic_year,
       a.group_id,
       a.title,
       a.message,
       a.attachment_name,
       a.attachment_path,
       a.created_at
     FROM announcements a
     LEFT JOIN intakes i
       ON i.intake_id = a.intake_id
     WHERE a.created_by_user_id = ?
     ORDER BY a.created_at DESC`,
    [userId]
  );

  return rows;
}


// Retrieve an announcement attachment only if it is visible to the student.
async function getStudentAnnouncementAttachment(userId, announcementId) {
  const [rows] = await pool.query(
    `SELECT
       a.attachment_name,
       a.attachment_path
     FROM announcements a
     INNER JOIN students s
       ON s.user_id = ?
     INNER JOIN intake_students ist
       ON ist.student_id = s.student_id
     LEFT JOIN group_memberships gm
       ON gm.student_id = s.student_id
      AND gm.end_date IS NULL
     WHERE
       a.announcement_id = ?
       AND a.attachment_path IS NOT NULL
       AND (
         a.target_type = 'all_students'

         OR (
           a.target_type = 'registration_year'
           AND a.intake_id = ist.intake_id
         )

         OR (
           a.target_type = 'proctor_group'
           AND (
             a.group_id = gm.group_id

             OR (
               a.group_id IS NULL
               AND EXISTS (
                 SELECT 1
                 FROM proctor_group_assignments pga
                 INNER JOIN proctors p
                   ON p.proctor_id = pga.proctor_id
                 WHERE p.user_id = a.created_by_user_id
                   AND pga.group_id = gm.group_id
                   AND pga.end_date IS NULL
               )
             )
           )
         )
       )
     LIMIT 1`,
    [userId, announcementId]
  );

  return rows[0] || null;
}

// Retrieve an attachment only if the authenticated user created the announcement.
async function getMyCreatedAnnouncementAttachment(userId, announcementId) {
  const [rows] = await pool.query(
    `SELECT
       attachment_name,
       attachment_path
     FROM announcements
     WHERE announcement_id = ?
       AND created_by_user_id = ?
       AND attachment_path IS NOT NULL`,
    [announcementId, userId]
  );

  return rows[0] || null;
}

module.exports = {
  createAnnouncement,
  getMyAnnouncements,
  getStudentAnnouncementAttachment,
  getMyCreatedAnnouncements,
  getMyCreatedAnnouncementAttachment,
};