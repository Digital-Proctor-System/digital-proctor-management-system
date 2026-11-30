const pool = require("../../config/database");

// Confirm that the Proctor is currently assigned to the group.
async function verifyProctorGroup(proctorId, groupId) {
  const [rows] = await pool.query(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE proctor_id = ?
       AND group_id = ?
       AND end_date IS NULL`,
    [proctorId, groupId]
  );

  if (rows.length === 0) {
    throw new Error("You are not assigned to this group.");
  }
}

// Create a meeting for an individual student or the whole group.
async function createMeeting(proctorId, meetingData) {
  const {
    groupId,
    intakeStudentId,
    meetingScope,
    title,
    instructions,
    meetingDate,
    startTime,
    meetingMode,
    meetingLink,
    venue,
  } = meetingData;

  await verifyProctorGroup(proctorId, groupId);

  if (!["individual", "group"].includes(meetingScope)) {
    throw new Error("Invalid meeting scope.");
  }

  if (!["online", "in_person"].includes(meetingMode)) {
    throw new Error("Invalid meeting mode.");
  }

  if (meetingScope === "individual" && !intakeStudentId) {
    throw new Error("Please select a student for an individual meeting.");
  }

  if (meetingScope === "group" && intakeStudentId) {
    throw new Error("A group meeting cannot have an individual student.");
  }

  if (meetingMode === "online" && !meetingLink) {
    throw new Error("Meeting link is required for an online meeting.");
  }

  if (meetingMode === "in_person" && !venue) {
    throw new Error("Venue is required for an in-person meeting.");
  }

  if (meetingScope === "individual") {
    const [students] = await pool.query(
      `SELECT membership_id
       FROM group_memberships
       WHERE group_id = ?
         AND student_id = (
           SELECT student_id
           FROM intake_students
           WHERE intake_student_id = ?
         )
         AND end_date IS NULL`,
      [groupId, intakeStudentId]
    );

    if (students.length === 0) {
      throw new Error("The selected student is not in your active group.");
    }
  }

  const [result] = await pool.query(
    `INSERT INTO proctor_meetings (
      group_id,
      proctor_id,
      intake_student_id,
      meeting_scope,
      title,
      instructions,
      meeting_date,
      start_time,
      meeting_mode,
      meeting_link,
      venue
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      groupId,
      proctorId,
      meetingScope === "individual" ? intakeStudentId : null,
      meetingScope,
      title,
      instructions || null,
      meetingDate,
      startTime,
      meetingMode,
      meetingMode === "online" ? meetingLink : null,
      meetingMode === "in_person" ? venue : null,
    ]
  );

  return {
    meetingId: result.insertId,
    ...meetingData,
  };
}

// Retrieve meetings intended for the authenticated student.
async function getMyMeetings(userId) {
  const [rows] = await pool.query(
    `SELECT DISTINCT
       pm.meeting_id,
       pm.group_id,
       pm.meeting_scope,
       pm.title,
       pm.instructions,
       pm.meeting_date,
       pm.start_time,
       pm.meeting_mode,
       pm.meeting_link,
       pm.venue,
       pm.meeting_status,
       pm.created_at
     FROM proctor_meetings pm
     INNER JOIN intake_students ist
       ON ist.intake_student_id = pm.intake_student_id
       OR pm.meeting_scope = 'group'
     INNER JOIN students s
       ON s.student_id = ist.student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = s.student_id
      AND gm.group_id = pm.group_id
      AND gm.end_date IS NULL
     WHERE s.user_id = ?
       AND (
         pm.meeting_scope = 'group'
         OR pm.intake_student_id = ist.intake_student_id
       )
       AND pm.meeting_status = 'scheduled'
     ORDER BY pm.meeting_date, pm.start_time`,
    [userId]
  );

  return rows;
}

// Retrieve all meetings created for a Proctor's group.
async function getGroupMeetings(proctorId, groupId) {
  await verifyProctorGroup(proctorId, groupId);

  const [rows] = await pool.query(
    `SELECT
       pm.*,
       s.full_name AS student_name,
       ist.student_id
     FROM proctor_meetings pm
     LEFT JOIN intake_students ist
       ON ist.intake_student_id = pm.intake_student_id
     LEFT JOIN students s
       ON s.student_id = ist.student_id
     WHERE pm.proctor_id = ?
       AND pm.group_id = ?
     ORDER BY pm.meeting_date DESC, pm.start_time DESC`,
    [proctorId, groupId]
  );

  return rows;
}

// Update an existing meeting created by the Proctor.
async function updateMeeting(proctorId, meetingId, meetingData) {
  const {
    title,
    instructions,
    meetingDate,
    startTime,
    meetingMode,
    meetingLink,
    venue,
  } = meetingData;

  const [meetings] = await pool.query(
    `SELECT meeting_id, meeting_status
     FROM proctor_meetings
     WHERE meeting_id = ?
       AND proctor_id = ?`,
    [meetingId, proctorId]
  );

  if (meetings.length === 0) {
    throw new Error("Meeting not found or you cannot manage it.");
  }

  if (meetings[0].meeting_status === "cancelled") {
    throw new Error("A cancelled meeting cannot be updated.");
  }

  if (!title || !meetingDate || !startTime) {
    throw new Error("Title, meeting date and start time are required.");
  }

  if (!["online", "in_person"].includes(meetingMode)) {
    throw new Error("Invalid meeting mode.");
  }

  if (meetingMode === "online" && !meetingLink) {
    throw new Error("Meeting link is required for an online meeting.");
  }

  if (meetingMode === "in_person" && !venue) {
    throw new Error("Venue is required for an in-person meeting.");
  }

  await pool.query(
    `UPDATE proctor_meetings
     SET title = ?,
         instructions = ?,
         meeting_date = ?,
         start_time = ?,
         meeting_mode = ?,
         meeting_link = ?,
         venue = ?
     WHERE meeting_id = ?
       AND proctor_id = ?`,
    [
      title,
      instructions || null,
      meetingDate,
      startTime,
      meetingMode,
      meetingMode === "online" ? meetingLink : null,
      meetingMode === "in_person" ? venue : null,
      meetingId,
      proctorId,
    ]
  );

  return { meetingId, ...meetingData };
}

// Cancel an existing meeting created by the Proctor.
async function cancelMeeting(proctorId, meetingId) {
  const [result] = await pool.query(
    `UPDATE proctor_meetings
     SET meeting_status = 'cancelled'
     WHERE meeting_id = ?
       AND proctor_id = ?
       AND meeting_status = 'scheduled'`,
    [meetingId, proctorId]
  );

  if (result.affectedRows === 0) {
    throw new Error("Meeting not found or it has already been cancelled.");
  }

  return { meetingId, meetingStatus: "cancelled" };
}

module.exports = {
  createMeeting,
  getMyMeetings,
  getGroupMeetings,
  updateMeeting,
  cancelMeeting
};