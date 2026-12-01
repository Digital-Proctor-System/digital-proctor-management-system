const express = require("express");
const router = express.Router();

const {
  getProctorGroupMarksController,
} = require("../controllers/proctorMarksController");

// Proctor views marks for a selected group and semester.
router.get(
  "/groups/:groupId/semesters/:semesterNumber",
  getProctorGroupMarksController
);

module.exports = router;
