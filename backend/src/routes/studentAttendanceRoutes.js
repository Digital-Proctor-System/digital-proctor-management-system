const express = require("express");
const router = express.Router();

const {
  getMyAttendance,
} = require("../controllers/attendanceController");

// Student views attendance for a particular semester attempt.
router.get(
  "/semester-records/:semesterRecordId",
  getMyAttendance
);

module.exports = router;
