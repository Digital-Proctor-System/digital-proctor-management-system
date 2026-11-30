const pool = require("../../config/database");

// Open a particular survey for a Proctor group.
async function openSurveySession({
  groupId,
  surveyTemplateId,
  proctorId,
}) {
  const [result] = await pool.query(
    `INSERT INTO survey_sessions (
       group_id,
       survey_template_id,
       is_open,
       opened_at,
       closed_at,
       opened_by_proctor_id,
       closed_by_proctor_id
     )
     VALUES (?, ?, TRUE, CURRENT_TIMESTAMP, NULL, ?, NULL)
     ON DUPLICATE KEY UPDATE
       is_open = TRUE,
       opened_at = CURRENT_TIMESTAMP,
       closed_at = NULL,
       opened_by_proctor_id = VALUES(opened_by_proctor_id),
       closed_by_proctor_id = NULL`,
    [groupId, surveyTemplateId, proctorId]
  );

  return result.insertId;
}

// Close a particular survey for a Proctor group.
async function closeSurveySession({
  groupId,
  surveyTemplateId,
  proctorId,
}) {
  const [result] = await pool.query(
    `UPDATE survey_sessions
     SET
       is_open = FALSE,
       closed_at = CURRENT_TIMESTAMP,
       closed_by_proctor_id = ?
     WHERE group_id = ?
       AND survey_template_id = ?
       AND is_open = TRUE`,
    [proctorId, groupId, surveyTemplateId]
  );

  return result.affectedRows > 0;
}

// Retrieve the four survey statuses for a semester and group.
async function getGroupSemesterSurveySessions({
  groupId,
  semesterNumber,
}) {
  const [rows] = await pool.query(
    `SELECT
       st.survey_template_id,
       st.semester_number,
       st.survey_stage,
       st.title,
       ss.survey_session_id,
       COALESCE(ss.is_open, FALSE) AS is_open,
       ss.opened_at,
       ss.closed_at
     FROM survey_templates st
     LEFT JOIN survey_sessions ss
       ON ss.survey_template_id = st.survey_template_id
       AND ss.group_id = ?
     WHERE st.semester_number = ?
       AND st.is_active = TRUE
     ORDER BY FIELD(
       st.survey_stage,
       'beginning',
       'after_internal_1',
       'after_internal_2',
       'after_internal_3'
     )`,
    [groupId, semesterNumber]
  );

  return rows;
}

module.exports = {
  openSurveySession,
  closeSurveySession,
  getGroupSemesterSurveySessions,
};
