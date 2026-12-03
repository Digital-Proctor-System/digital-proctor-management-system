const pool = require("../../config/database");

// Save or update the Proctor's feedback on one submitted student survey.
// Only the proctor_feedback column of that exact student_survey_id changes.
// Returns null when the student has not submitted this survey session.
async function saveProctorSurveyFeedback({
  surveySessionId,
  intakeStudentId,
  proctorFeedback,
}) {
  const [submissions] = await pool.query(
    `SELECT student_survey_id
     FROM student_surveys
     WHERE survey_session_id = ?
       AND intake_student_id = ?
     LIMIT 1`,
    [surveySessionId, intakeStudentId]
  );

  if (submissions.length === 0) {
    return null;
  }

  const studentSurveyId = submissions[0].student_survey_id;

    await pool.query(
        `UPDATE student_surveys
        SET proctor_feedback = ?
        WHERE student_survey_id = ?`,
        [proctorFeedback, studentSurveyId]
    );

  // Read the stored value back so the response reflects the database.
  const [saved] = await pool.query(
    `SELECT student_survey_id, submitted_at, proctor_feedback
     FROM student_surveys
     WHERE student_survey_id = ?`,
    [studentSurveyId]
  );

  return {
    studentSurveyId: saved[0].student_survey_id,
    submittedAt: saved[0].submitted_at,
    proctorFeedback: saved[0].proctor_feedback,
  };
}

module.exports = {
  saveProctorSurveyFeedback,
};