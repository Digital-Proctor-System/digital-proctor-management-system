import apiClient from "./client";

// Retrieve the logged-in Proctor's profile and completion status.
export function getProctorProfile() {
  return apiClient.get("/proctor/profile");
}

// Update the logged-in Proctor's profile.
export function updateProctorProfile(profileData) {
  return apiClient.put("/proctor/profile", profileData);
}

// Retrieve the active groups assigned to the logged-in Proctor.
export function getProctorGroups() {
  return apiClient.get("/proctor/groups");
}

// Retrieve the active students of one group assigned to the logged-in Proctor.
export function getProctorGroupStudents(groupId) {
  return apiClient.get(
    `/proctor/groups/${encodeURIComponent(groupId)}/students`
  );
}

// Retrieve subject-wise attendance for one assigned group and semester.
// Response body: { attendance: [...rows], alerts: [...rows] }
export function getProctorGroupAttendance(groupId, semesterNumber) {
  return apiClient.get(
    `/proctor/attendance/groups/${encodeURIComponent(
      groupId
    )}/semesters/${encodeURIComponent(semesterNumber)}`
  );
}

// Retrieve read-only marks for one assigned group and semester.
// Response body: { groupId, semesterNumber, students: [...] }
export function getProctorGroupMarks(groupId, semesterNumber) {
  return apiClient.get(
    `/proctor/marks/groups/${encodeURIComponent(
      groupId
    )}/semesters/${encodeURIComponent(semesterNumber)}`
  );
}

// Retrieve the survey templates and this group's sessions for a semester.
// Response body: { sessions: [ { survey_template_id, semester_number,
//   survey_stage, title, survey_session_id, is_open, opened_at,
//   closed_at } ] }
export function getProctorSurveySessions(groupId, semesterNumber) {
  return apiClient.get(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/semesters/${encodeURIComponent(semesterNumber)}/sessions`
  );
}

// Open (or reopen) one survey template for a group. CHANGES SERVER DATA.
// Response body: { message, surveySessionId }
export function openProctorSurvey(groupId, surveyTemplateId) {
  return apiClient.post(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/templates/${encodeURIComponent(surveyTemplateId)}/open`
  );
}

// Close one survey template for a group. CHANGES SERVER DATA.
// Response body: { message }
export function closeProctorSurvey(groupId, surveyTemplateId) {
  return apiClient.patch(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/templates/${encodeURIComponent(surveyTemplateId)}/close`
  );
}

// Retrieve submitted/pending status of every active student for a session.
// Response body: { students: [ { intakeStudentId, studentId, usn, fullName,
//   submitted, submittedAt } ] }
export function getProctorSurveySubmissions(groupId, surveySessionId) {
  return apiClient.get(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/sessions/${encodeURIComponent(surveySessionId)}/submissions`
  );
}

// Retrieve one student's submitted answers for a session.
// Response body: { studentSurveyId, submittedAt, semesterNumber,
//   surveyStage, answers: [ { surveyQuestionId, questionText, answerText } ] }
export function getProctorStudentSurveyAnswers(
  groupId,
  surveySessionId,
  intakeStudentId
) {
  return apiClient.get(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/sessions/${encodeURIComponent(
      surveySessionId
    )}/students/${encodeURIComponent(intakeStudentId)}/answers`
  );
}

// Save or update Proctor feedback on one student's submitted survey.
// CHANGES SERVER DATA.
// Response body: { message, groupId, surveySessionId, intakeStudentId,
//   studentSurveyId, proctorFeedback }
export function saveProctorStudentSurveyFeedback(
  groupId,
  surveySessionId,
  intakeStudentId,
  proctorFeedback
) {
  return apiClient.patch(
    `/proctor/surveys/groups/${encodeURIComponent(
      groupId
    )}/sessions/${encodeURIComponent(
      surveySessionId
    )}/students/${encodeURIComponent(
      intakeStudentId
    )}/feedback`,
    { proctorFeedback }
  );
}