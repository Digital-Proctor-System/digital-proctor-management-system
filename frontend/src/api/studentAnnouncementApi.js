import apiClient from "./client";

// Retrieve announcements intended for the logged-in Student.
export function getStudentAnnouncements() {
  return apiClient.get("/student/announcements/");
}

// Download an attachment from an announcement visible to the Student.
export function downloadStudentAnnouncementAttachment(announcementId) {
  return apiClient.get(
    `/student/announcements/${encodeURIComponent(announcementId)}/attachment`,
    {
      responseType: "blob",
    }
  );
}
