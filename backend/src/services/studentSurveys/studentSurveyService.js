const pool = require("../../config/database");

// Submit a survey with all its answers.
async function submitStudentSurvey({
  surveySessionId,
  intakeStudentId,
  answers,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Check that the survey session exists and is currently open.
    const [sessions] = await connection.query(
      `SELECT
         ss.survey_session_id,
         ss.is_open,
         st.survey_template_id,
         st.semester_number
       FROM survey_sessions ss
       INNER JOIN survey_templates st
         ON ss.survey_template_id = st.survey_template_id
       WHERE ss.survey_session_id = ?
       FOR UPDATE`,
      [surveySessionId]
    );

    if (sessions.length === 0) {
      throw new Error("Survey session not found.");
    }

    const session = sessions[0];

    if (!session.is_open) {
      throw new Error("This survey is currently closed.");
    }

    if (session.semester_number < 3 || session.semester_number > 8) {
      throw new Error("Surveys are available only for semesters 3 to 8.");
    }

    // Retrieve active questions belonging to this survey.
    const [questions] = await connection.query(
      `SELECT
         survey_question_id,
         is_required,
         answer_options
       FROM survey_questions
       WHERE survey_template_id = ?
         AND is_active = TRUE`,
      [session.survey_template_id]
    );

    if (questions.length === 0) {
      throw new Error("No active questions are available for this survey.");
    }

    if (!Array.isArray(answers)) {
      throw new Error("Survey answers must be provided as an array.");
    }

    const questionMap = new Map(
      questions.map((question) => [
        question.survey_question_id,
        question,
      ])
    );

    const answeredQuestions = new Set();

    for (const answer of answers) {
      const questionId = Number(answer.surveyQuestionId);
      const question = questionMap.get(questionId);

      if (!question) {
        throw new Error("An invalid survey question was provided.");
      }

      if (answeredQuestions.has(questionId)) {
        throw new Error("Duplicate answers for a question are not allowed.");
      }

      answeredQuestions.add(questionId);

      if (
        answer.answerText !== null &&
        answer.answerText !== undefined &&
        typeof answer.answerText !== "string"
      ) {
        throw new Error("Survey answers must be text.");
      }

      if (
        question.answer_options &&
        answer.answerText !== null &&
        answer.answerText !== undefined
      ) {
        const allowedOptions = question.answer_options;

        if (
          !Array.isArray(allowedOptions) ||
          !allowedOptions.includes(answer.answerText)
        ) {
          throw new Error("Invalid answer option selected.");
        }
      }

      if (
        question.is_required &&
        (!answer.answerText || !answer.answerText.trim())
      ) {
        throw new Error("Please answer all required questions.");
      }
    }

    // Check that every required question has been answered.
    for (const question of questions) {
      if (
        question.is_required &&
        !answeredQuestions.has(question.survey_question_id)
      ) {
        throw new Error("Please answer all required questions.");
      }
    }

    // Check whether the student has already submitted this survey.
    const [existingSubmissions] = await connection.query(
      `SELECT student_survey_id
      FROM student_surveys
      WHERE survey_session_id = ?
        AND intake_student_id = ?
      FOR UPDATE`,
      [surveySessionId, intakeStudentId]
    );

    let studentSurveyId;

    if (existingSubmissions.length > 0) {
      // Reuse the existing submission.
      studentSurveyId = existingSubmissions[0].student_survey_id;

      // Replace the previous answers.
      await connection.query(
        `DELETE FROM student_survey_answers
        WHERE student_survey_id = ?`,
        [studentSurveyId]
      );

      // Update the latest submission timestamp.
      await connection.query(
        `UPDATE student_surveys
        SET submitted_at = CURRENT_TIMESTAMP
        WHERE student_survey_id = ?`,
        [studentSurveyId]
      );
    } else {
      // Create a new submission.
      const [submissionResult] = await connection.query(
        `INSERT INTO student_surveys (
          survey_session_id,
          intake_student_id
        )
        VALUES (?, ?)`,
        [surveySessionId, intakeStudentId]
      );

      studentSurveyId = submissionResult.insertId;
    }

    // Save the individual answers.
    for (const answer of answers) {
      await connection.query(
        `INSERT INTO student_survey_answers (
           student_survey_id,
           survey_question_id,
           answer_text
         )
         VALUES (?, ?, ?)`,
        [
          studentSurveyId,
          Number(answer.surveyQuestionId),
          answer.answerText ?? null,
        ]
      );
    }

    await connection.commit();

    return {
      studentSurveyId,
      submitted: true,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  submitStudentSurvey,
};
