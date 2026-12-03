const express = require("express");
const router = express.Router();

const {
  getMyAttendance,
  getMyCurrentAttendance,
} = require("../controllers/attendanceController");

// Student views attendance for their current semester and active attempt.
router.get("/current", getMyCurrentAttendance);

// Student views attendance for a particular semester attempt.
router.get(
  "/semester-records/:semesterRecordId",
  getMyAttendance
);

module.exports = router;