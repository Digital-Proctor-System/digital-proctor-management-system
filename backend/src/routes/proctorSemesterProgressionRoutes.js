const express = require("express");

const {
  getEligibleStudents,
  submitSemesterCompletion,
  submitBulkSemesterCompletion,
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

// Submit semester progression across multiple assigned groups atomically.
router.post(
  "/completion/bulk",
  submitBulkSemesterCompletion
);

// Get details of a submitted completion batch.
router.get(
  "/completion/:batchId",
  getSemesterCompletionDetails
);

module.exports = router;
