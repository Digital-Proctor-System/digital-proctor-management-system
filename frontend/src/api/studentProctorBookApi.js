import apiClient from "./client";

// Meetings intended for the logged-in Student.
export function getStudentMeetings() {
  return apiClient.get("/student/meetings/");
}

// Achievement records belonging to the logged-in Student.
export function getStudentAchievements() {
  return apiClient.get("/student/achievements/");
}

// Submit an achievement. Use FormData to support an optional certificate.
export function submitStudentAchievement(formData) {
  return apiClient.post("/student/achievements/", formData);
}

// Download an achievement certificate.
export function downloadStudentAchievementAttachment(achievementId) {
  return apiClient.get(
    `/student/achievements/${encodeURIComponent(achievementId)}/attachment`,
    {
      responseType: "blob",
    }
  );
}

// Activity records belonging to the logged-in Student.
export function getStudentActivities() {
  return apiClient.get("/student/activities/");
}

// Submit an activity. Use FormData to support an optional certificate.
export function submitStudentActivity(formData) {
  return apiClient.post("/student/activities/", formData);
}

// Download an activity certificate.
export function downloadStudentActivityAttachment(activityId) {
  return apiClient.get(
    `/student/activities/${encodeURIComponent(activityId)}/attachment`,
    {
      responseType: "blob",
    }
  );
}
