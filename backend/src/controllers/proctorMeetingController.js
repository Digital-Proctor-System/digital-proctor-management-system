const {
  createMeeting,
  getMyMeetings,
  getGroupMeetings,
  updateMeeting,
  cancelMeeting,
} = require("../services/proctorMeetings/proctorMeetingService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

const {
  createHodMeeting,
  getGroupHodMeetings,
} = require("../services/proctorMeetings/proctorHodMeetingService");

// Proctor creates an individual or group meeting.
async function createProctorMeeting(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const meeting = await createMeeting(proctorId, req.body);

    return res.status(201).json({
      message: "Meeting created successfully.",
      meeting,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views meetings intended for them.
async function getStudentMeetings(req, res) {
  try {
    const meetings = await getMyMeetings(req.user.userId);

    return res.status(200).json({ meetings });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views meetings created for a particular group.
async function getProctorGroupMeetings(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const meetings = await getGroupMeetings(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ meetings });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor updates an existing meeting.
async function updateProctorMeeting(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const meeting = await updateMeeting(
      proctorId,
      req.params.meetingId,
      req.body
    );

    return res.status(200).json({
      message: "Meeting updated successfully.",
      meeting,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor cancels an existing meeting.
async function cancelProctorMeeting(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const result = await cancelMeeting(
      proctorId,
      req.params.meetingId
    );

    return res.status(200).json({
      message: "Meeting cancelled successfully.",
      meeting: result,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor records a completed HOD meeting.
async function createProctorHodMeeting(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const meeting = await createHodMeeting(proctorId, req.body);

    return res.status(201).json({
      message: "HOD meeting recorded successfully.",
      meeting,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views HOD meeting history for an assigned group.
async function getProctorGroupHodMeetings(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const meetings = await getGroupHodMeetings(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ meetings });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  createProctorMeeting,
  getStudentMeetings,
  getProctorGroupMeetings,
  updateProctorMeeting,
  cancelProctorMeeting,
  createProctorHodMeeting,
  getProctorGroupHodMeetings,
};