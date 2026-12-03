import apiClient from "./client";

// Retrieve all surveys available to the logged-in Student.
export function getMySurveys() {
  return apiClient.get("/student/surveys/");
}

// Retrieve the status of one survey.
export function getMySurveyStatus(sessionId) {
  return apiClient.get(
    `/student/surveys/${encodeURIComponent(sessionId)}/status`
  );
}

// Submit answers to an open survey.
export function submitMySurvey(sessionId, answers) {
  return apiClient.post(
    `/student/surveys/${encodeURIComponent(sessionId)}/submit`,
    { answers }
  );
}

// Retrieve submitted answers and Proctor feedback.
export function getMySurveyAnswers(sessionId) {
  return apiClient.get(
    `/student/surveys/${encodeURIComponent(sessionId)}/answers`
  );
}