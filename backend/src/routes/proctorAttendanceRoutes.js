const express = require("express");
const router = express.Router();

const {
  getProctorGroupAttendance,
} = require("../controllers/attendanceController");

// Proctor views attendance for a selected group and semester.
router.get(
  "/groups/:groupId/semesters/:semesterNumber",
  getProctorGroupAttendance
);

module.exports = router;
