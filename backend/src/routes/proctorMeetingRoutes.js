const express = require("express");
const router = express.Router();

const {
  createProctorMeeting,
  getProctorGroupMeetings,
  updateProctorMeeting,
  cancelProctorMeeting,
  createProctorHodMeeting,
  getProctorGroupHodMeetings,
} = require("../controllers/proctorMeetingController");

// Proctor creates an individual or group meeting.
router.post("/", createProctorMeeting);

// Proctor views meetings created for an assigned group.
router.get("/groups/:groupId", getProctorGroupMeetings);

// Proctor updates an existing meeting.
router.patch("/:meetingId", updateProctorMeeting);

// Proctor cancels an existing meeting.
router.patch("/:meetingId/cancel", cancelProctorMeeting);

// Proctor records a completed HOD meeting.
router.post("/hod", createProctorHodMeeting);

// Proctor views HOD meeting history for an assigned group.
router.get("/groups/:groupId/hod", getProctorGroupHodMeetings);

module.exports = router;