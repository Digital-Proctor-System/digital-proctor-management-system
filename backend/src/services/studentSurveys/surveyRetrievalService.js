const pool = require("../../config/database");

// Retrieve active survey templates and questions for a semester.
async function getSemesterSurveyTemplates(semesterNumber) {
  const [rows] = await pool.query(
    `SELECT
       st.survey_template_id,
       st.semester_number,
       st.survey_stage,
       st.title,
       sq.survey_question_id,
       sq.question_text,
       sq.answer_options,
       sq.question_order,
       sq.is_required
     FROM survey_templates st
     LEFT JOIN survey_questions sq
       ON st.survey_template_id = sq.survey_template_id
       AND sq.is_active = TRUE
     WHERE st.semester_number = ?
       AND st.is_active = TRUE
     ORDER BY FIELD(
       st.survey_stage,
       'beginning',
       'after_internal_1',
       'after_internal_2',
       'after_internal_3'
     ),
     sq.question_order`,
    [semesterNumber]
  );

  const templates = new Map();

  for (const row of rows) {
    if (!templates.has(row.survey_template_id)) {
      templates.set(row.survey_template_id, {
        surveyTemplateId: row.survey_template_id,
        semesterNumber: row.semester_number,
        surveyStage: row.survey_stage,
        title: row.title,
        questions: [],
      });
    }

    if (row.survey_question_id !== null) {
      templates.get(row.survey_template_id).questions.push({
        surveyQuestionId: row.survey_question_id,
        questionText: row.question_text,
        questionOrder: row.question_order,
        isRequired: row.is_required,
        answerOptions: row.answer_options,
      });
    }
  }

  return Array.from(templates.values());
}


// Retrieve a student's submission status for a survey session.
async function getStudentSurveyStatus({
  surveySessionId,
  intakeStudentId,
}) {
  const [rows] = await pool.query(
    `SELECT
       ss.survey_session_id,
       ss.is_open,
       ss.opened_at,
       ss.closed_at,
       st.survey_stage,
       st.semester_number,
       sub.student_survey_id,
       sub.submitted_at,
       sub.proctor_feedback
     FROM survey_sessions ss
     INNER JOIN survey_templates st
       ON ss.survey_template_id = st.survey_template_id
     LEFT JOIN student_surveys sub
       ON sub.survey_session_id = ss.survey_session_id
       AND sub.intake_student_id = ?
     WHERE ss.survey_session_id = ?`,
    [intakeStudentId, surveySessionId]
  );

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];

  let status = "Not opened yet";

  if (row.student_survey_id) {
    status = "Submitted";
  } else if (row.is_open) {
    status = "Open - Not submitted";
  }

  return {
    surveySessionId: row.survey_session_id,
    semesterNumber: row.semester_number,
    surveyStage: row.survey_stage,
    isOpen: row.is_open,
    openedAt: row.opened_at,
    closedAt: row.closed_at,
    status,
    submittedAt: row.submitted_at,
    hasProctorFeedback: Boolean(
      row.proctor_feedback && row.proctor_feedback.trim() !== ""
    ),
  };
}


// Retrieve submitted answers for a particular student.
async function getStudentSurveyAnswers({
  surveySessionId,
  intakeStudentId,
}) {
  const [rows] = await pool.query(
    `SELECT
       sub.student_survey_id,
       sub.submitted_at,
       sub.proctor_feedback,
       st.survey_stage,
       st.semester_number,
       sq.survey_question_id,
       sq.question_text,
       ans.answer_text
     FROM student_surveys sub
     INNER JOIN survey_sessions ss
       ON sub.survey_session_id = ss.survey_session_id
     INNER JOIN survey_templates st
       ON ss.survey_template_id = st.survey_template_id
     INNER JOIN student_survey_answers ans
       ON sub.student_survey_id = ans.student_survey_id
     INNER JOIN survey_questions sq
       ON ans.survey_question_id = sq.survey_question_id
     WHERE sub.survey_session_id = ?
       AND sub.intake_student_id = ?
     ORDER BY sq.question_order`,
    [surveySessionId, intakeStudentId]
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    studentSurveyId: rows[0].student_survey_id,
    submittedAt: rows[0].submitted_at,
    proctorFeedback: rows[0].proctor_feedback ?? null,
    semesterNumber: rows[0].semester_number,
    surveyStage: rows[0].survey_stage,
    answers: rows.map((row) => ({
      surveyQuestionId: row.survey_question_id,
      questionText: row.question_text,
      answerText: row.answer_text,
    })),
  };
}


// Retrieve survey completion status for all students in a Proctor group.
async function getGroupSurveyStatus({
  groupId,
  surveySessionId,
}) {
  const [rows] = await pool.query(
    `SELECT
       ist.intake_student_id,
       s.student_id,
       s.usn,
       s.full_name,
       sub.student_survey_id,
       sub.submitted_at
     FROM group_memberships gm
     INNER JOIN proctor_groups pg
       ON gm.group_id = pg.group_id
     INNER JOIN intake_students ist
       ON gm.student_id = ist.student_id
       AND ist.intake_id = pg.intake_id
       AND ist.section = pg.section
     INNER JOIN students s
       ON ist.student_id = s.student_id
     LEFT JOIN student_surveys sub
       ON sub.intake_student_id = ist.intake_student_id
       AND sub.survey_session_id = ?
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn`,
    [surveySessionId, groupId]
  );

  return rows.map((row) => ({
    intakeStudentId: row.intake_student_id,
    studentId: row.student_id,
    usn: row.usn,
    fullName: row.full_name,
    submitted: Boolean(row.student_survey_id),
    submittedAt: row.submitted_at,
  }));
}


// Retrieve all submitted responses for a Proctor group and survey.
async function getGroupSurveyResponses({
  groupId,
  surveySessionId,
}) {
  const [rows] = await pool.query(
    `SELECT
       ist.intake_student_id,
       s.usn,
       s.full_name,
       sub.student_survey_id,
       sub.submitted_at,
       sq.survey_question_id,
       sq.question_text,
       ans.answer_text
     FROM group_memberships gm
     INNER JOIN intake_students ist
       ON gm.intake_student_id = ist.intake_student_id
     INNER JOIN students s
       ON ist.student_id = s.student_id
     INNER JOIN student_surveys sub
       ON sub.intake_student_id = ist.intake_student_id
       AND sub.survey_session_id = ?
     INNER JOIN student_survey_answers ans
       ON ans.student_survey_id = sub.student_survey_id
     INNER JOIN survey_questions sq
       ON sq.survey_question_id = ans.survey_question_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn, sq.question_order`,
    [surveySessionId, groupId]
  );

  const responses = new Map();

  for (const row of rows) {
    if (!responses.has(row.student_survey_id)) {
      responses.set(row.student_survey_id, {
        intakeStudentId: row.intake_student_id,
        usn: row.usn,
        fullName: row.full_name,
        studentSurveyId: row.student_survey_id,
        submittedAt: row.submitted_at,
        answers: [],
      });
    }

    responses.get(row.student_survey_id).answers.push({
      surveyQuestionId: row.survey_question_id,
      questionText: row.question_text,
      answerText: row.answer_text,
    });
  }

  return Array.from(responses.values());
}

module.exports = {
  getSemesterSurveyTemplates,
  getStudentSurveyStatus,
  getStudentSurveyAnswers,
  getGroupSurveyStatus,
  getGroupSurveyResponses,
};