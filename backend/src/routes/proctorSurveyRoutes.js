const express = require("express");

const {
  getProctorSurveySessions,
  openGroupSurvey,
  closeGroupSurvey,
  getGroupSurveySubmissions,
  getGroupSurveyAnswers,
  getProctorStudentSurveyAnswers,
} = require("../controllers/studentSurveyController");

const router = express.Router();

// Get survey sessions for a group and semester.
router.get(
  "/groups/:groupId/semesters/:semesterNumber/sessions",
  getProctorSurveySessions
);

// Open a particular survey template.
router.post(
  "/groups/:groupId/templates/:surveyTemplateId/open",
  openGroupSurvey
);

// Close a particular survey template.
router.patch(
  "/groups/:groupId/templates/:surveyTemplateId/close",
  closeGroupSurvey
);

// View submission status for all students.
router.get(
  "/groups/:groupId/sessions/:surveySessionId/submissions",
  getGroupSurveySubmissions
);

// View submitted answers for an individual student.
router.get(
  "/groups/:groupId/sessions/:surveySessionId/students/:intakeStudentId/answers",
  getProctorStudentSurveyAnswers
);

module.exports = router;
