const express = require("express");

const {
  createInteraction,
  getStudentInteractions,
} = require("../controllers/parentInteractionController");

const router = express.Router();

// Record a parent/guardian interaction.
router.post("/", createInteraction);

// Retrieve interaction history for a student.
router.get(
  "/students/:intakeStudentId",
  getStudentInteractions
);

module.exports = router;
