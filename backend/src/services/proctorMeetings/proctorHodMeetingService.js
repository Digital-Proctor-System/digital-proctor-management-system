const pool = require("../../config/database");

// Confirm that the Proctor is currently assigned to the group.
async function verifyProctorGroup(proctorId, groupId) {
  const [rows] = await pool.execute(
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

// Record the completed HOD meeting for a semester.
async function createHodMeeting(proctorId, meetingData) {
  const {
    groupId,
    semesterNumber,
    meetingDate,
    discussionDetails,
  } = meetingData;

  await verifyProctorGroup(proctorId, groupId);

  const semester = Number(semesterNumber);

  if (!Number.isInteger(semester) || semester < 3 || semester > 8) {
    throw new Error("Semester number must be between 3 and 8.");
  }

  if (!meetingDate || !discussionDetails?.trim()) {
    throw new Error("Meeting date and discussion details are required.");
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO proctor_hod_meetings (
        group_id,
        proctor_id,
        semester_number,
        meeting_date,
        discussion_details
      )
      VALUES (?, ?, ?, ?, ?)`,
      [
        groupId,
        proctorId,
        semester,
        meetingDate,
        discussionDetails.trim(),
      ]
    );

    return {
      hodMeetingId: result.insertId,
      groupId,
      semesterNumber: semester,
      meetingDate,
      discussionDetails: discussionDetails.trim(),
    };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new Error("An HOD meeting has already been recorded for this group and semester.");
    }

    throw error;
  }
}

// Retrieve HOD meeting records for an assigned group.
async function getGroupHodMeetings(proctorId, groupId) {
  await verifyProctorGroup(proctorId, groupId);

  const [rows] = await pool.execute(
    `SELECT
       hod_meeting_id,
       group_id,
       proctor_id,
       semester_number,
       meeting_date,
       discussion_details,
       created_at,
       updated_at
     FROM proctor_hod_meetings
     WHERE group_id = ?
       AND proctor_id = ?
     ORDER BY semester_number`,
    [groupId, proctorId]
  );

  return rows;
}

module.exports = {
  createHodMeeting,
  getGroupHodMeetings,
};
