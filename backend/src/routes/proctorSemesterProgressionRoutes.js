const express = require("express");

const {
  getEligibleStudents,
  submitSemesterCompletion,
  getSemesterCompletionDetails,
} = require("../controllers/semesterProgressionController");

const router = express.Router();

// Get students eligible for a selected semester in a group.
router.get(
  "/groups/:groupId/semesters/:semesterNumber/students",
  getEligibleStudents
);

// Submit progression outcomes for all eligible students.
router.post(
  "/completion",
  submitSemesterCompletion
);

// Get details of a submitted completion batch.
router.get(
  "/completion/:batchId",
  getSemesterCompletionDetails
);

module.exports = router;
