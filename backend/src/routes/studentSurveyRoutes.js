const express = require("express");

const {
  getMySurveys,
  getMySurveyStatus,
  submitMySurvey,
  getMySurveyAnswers,
} = require("../controllers/studentSurveyController");

const router = express.Router();

// Get all surveys available to the logged-in student.
router.get("/", getMySurveys);

// Get the student's status for a particular survey.
router.get("/:sessionId/status", getMySurveyStatus);

// Submit responses to a survey.
router.post("/:sessionId/submit", submitMySurvey);

// View the student's submitted answers.
router.get("/:sessionId/answers", getMySurveyAnswers);

module.exports = router;
