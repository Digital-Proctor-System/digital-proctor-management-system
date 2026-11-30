const pool = require("../../config/database");

const VALID_SURVEY_STAGES = [
  "beginning",
  "after_internal_1",
  "after_internal_2",
  "after_internal_3",
];

// Create a survey template for semesters 3–8.
async function createSurveyTemplate({
  semesterNumber,
  surveyStage,
  title,
}) {
  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 3 ||
    semesterNumber > 8
  ) {
    throw new Error("Surveys are available only for semesters 3 to 8.");
  }

  if (!VALID_SURVEY_STAGES.includes(surveyStage)) {
    throw new Error("Invalid survey stage.");
  }

  const [result] = await pool.query(
    `INSERT INTO survey_templates
      (semester_number, survey_stage, title)
     VALUES (?, ?, ?)`,
    [semesterNumber, surveyStage, title]
  );

  return result.insertId;
}

// Add a question to a survey template.
async function addSurveyQuestion({
  surveyTemplateId,
  questionText,
  answerOptions = null,
  questionOrder,
  isRequired = true,
}) {
  const [result] = await pool.query(
    `INSERT INTO survey_questions
      (survey_template_id, question_text, answer_options, question_order, is_required)
     VALUES (?, ?, ?, ?, ?)`,
    [
      surveyTemplateId,
      questionText,
      answerOptions ? JSON.stringify(answerOptions) : null,
      questionOrder,
      isRequired,
    ]
  );

  return result.insertId;
}

// Retrieve a survey template and its questions.
async function getSurveyTemplateWithQuestions(surveyTemplateId) {
  const [rows] = await pool.query(
    `SELECT
        st.survey_template_id,
        st.semester_number,
        st.survey_stage,
        st.title,
        st.is_active,
        sq.survey_question_id,
        sq.question_text,
        sq.answer_options,
        sq.question_order,
        sq.is_required,
        sq.is_active AS question_is_active
     FROM survey_templates st
     LEFT JOIN survey_questions sq
       ON st.survey_template_id = sq.survey_template_id
     WHERE st.survey_template_id = ?
     ORDER BY sq.question_order`,
    [surveyTemplateId]
  );

  if (rows.length === 0) {
    return null;
  }

  const template = {
    surveyTemplateId: rows[0].survey_template_id,
    semesterNumber: rows[0].semester_number,
    surveyStage: rows[0].survey_stage,
    title: rows[0].title,
    isActive: rows[0].is_active,
    questions: [],
  };

  for (const row of rows) {
    if (row.survey_question_id !== null) {
      template.questions.push({
        surveyQuestionId: row.survey_question_id,
        questionText: row.question_text,
        questionOrder: row.question_order,
        isRequired: row.is_required,
        answerOptions: row.answer_options,
        isActive: row.question_is_active,
      });
    }
  }

  return template;
}

// Update an existing survey question.
async function updateSurveyQuestion({
  surveyQuestionId,
  questionText,
  answerOptions,
  questionOrder,
  isRequired,
  isActive,
}) {
  const [result] = await pool.query(
    `UPDATE survey_questions
     SET
       question_text = COALESCE(?, question_text),
       answer_options = CASE
          WHEN ? = 1 THEN ?
          ELSE answer_options
        END,
       question_order = COALESCE(?, question_order),
       is_required = COALESCE(?, is_required),
       is_active = COALESCE(?, is_active)
     WHERE survey_question_id = ?`,
    [
      questionText ?? null,
      answerOptions !== undefined ? 1 : 0,
      answerOptions === undefined || answerOptions === null
        ? null
        : JSON.stringify(answerOptions),
      questionOrder ?? null,
      isRequired ?? null,
      isActive ?? null,
      surveyQuestionId,
    ]
  );

  return result.affectedRows > 0;
}

module.exports = {
  createSurveyTemplate,
  addSurveyQuestion,
  getSurveyTemplateWithQuestions,
  updateSurveyQuestion,
};
