const pool = require("../../config/database");

// Student submits a club detail.
async function createClubDetail(userId, clubData) {
  const {
    clubName,
    position,
    semesterJoined,
  } = clubData;

  const semester = Number(semesterJoined);

  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    throw new Error("Semester joined must be between 1 and 8.");
  }

  if (
    typeof clubName !== "string" ||
    !clubName.trim() ||
    typeof position !== "string" ||
    !position.trim()
  ) {
    throw new Error("Club name and position are required.");
  }

  const [studentRows] = await pool.execute(
    `SELECT ist.intake_student_id
     FROM students s
     INNER JOIN intake_students ist
       ON ist.student_id = s.student_id
     WHERE s.user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (studentRows.length === 0) {
    throw new Error("Student record not found.");
  }

  const intakeStudentId = studentRows[0].intake_student_id;

  const [result] = await pool.execute(
    `INSERT INTO student_club_details (
       intake_student_id,
       club_name,
       position,
       semester_joined
     )
     VALUES (?, ?, ?, ?)`,
    [
      intakeStudentId,
      clubName.trim(),
      position.trim(),
      semester,
    ]
  );

  return {
    clubDetailId: result.insertId,
    clubName: clubName.trim(),
    position: position.trim(),
    semesterJoined: semester,
    verificationStatus: "pending",
  };
}

// Student views their club details.
async function getMyClubDetails(userId) {
  const [rows] = await pool.execute(
    `SELECT
       club_detail_id,
       club_name,
       position,
       semester_joined,
       verification_status,
       proctor_feedback,
       verified_at,
       created_at
     FROM student_club_details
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

// Proctor views club details submitted by students in an assigned group.
async function getGroupClubDetails(proctorId, groupId) {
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
       scd.club_detail_id,
       scd.intake_student_id,
       s.usn,
       s.full_name,
       scd.club_name,
       scd.position,
       scd.semester_joined,
       scd.verification_status,
       scd.proctor_feedback,
       scd.created_at
     FROM student_club_details scd
     INNER JOIN intake_students ist
       ON ist.intake_student_id = scd.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY scd.created_at DESC`,
    [groupId]
  );

  return rows;
}

// Proctor verifies or rejects a club detail.
async function reviewClubDetail({
  clubDetailId,
  proctorId,
  groupId,
  verificationStatus,
  proctorFeedback,
}) {
  if (!["verified", "rejected"].includes(verificationStatus)) {
    throw new Error("Invalid club verification status.");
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
    `UPDATE student_club_details scd
     INNER JOIN intake_students ist
       ON ist.intake_student_id = scd.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     SET
       scd.verification_status = ?,
       scd.proctor_feedback = ?,
       scd.verified_by_proctor_id = ?,
       scd.verified_at = CURRENT_TIMESTAMP
     WHERE scd.club_detail_id = ?
       AND gm.group_id = ?
       AND gm.end_date IS NULL
       AND scd.verification_status = 'pending'`,
    [
      verificationStatus,
      proctorFeedback || null,
      proctorId,
      clubDetailId,
      groupId,
    ]
  );

  if (result.affectedRows === 0) {
    throw new Error(
      "Club detail not found, not assigned to your group, or already reviewed."
    );
  }

  return {
    clubDetailId,
    verificationStatus,
    proctorFeedback: proctorFeedback || null,
  };
}

module.exports = {
  createClubDetail,
  getMyClubDetails,
  getGroupClubDetails,
  reviewClubDetail,
};
