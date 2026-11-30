const express = require("express");
const router = express.Router();

const {
  getStudentMeetings,
} = require("../controllers/proctorMeetingController");

// Student views meetings intended for them.
router.get("/", getStudentMeetings);

module.exports = router;