import apiClient from "./client";

export function getAdminAnnouncements() {
  return apiClient.get("/admin/announcements/");
}

export function publishAdminAnnouncement({
  targetType,
  intakeId,
  title,
  message,
  attachment,
}) {
  if (attachment) {
    const formData = new FormData();
    formData.append("targetType", targetType);

    if (targetType === "registration_year" && intakeId != null) {
      formData.append("intakeId", String(intakeId));
    }

    formData.append("title", title);
    formData.append("message", message);
    formData.append("attachment", attachment);

    return apiClient.post("/admin/announcements/", formData, {
      headers: {
        "Content-Type": false,
      },
    });
  }

  const body = {
    targetType,
    title,
    message,
  };

  if (targetType === "registration_year" && intakeId != null) {
    body.intakeId = intakeId;
  }

  return apiClient.post("/admin/announcements/", body);
}

export function downloadAdminAnnouncementAttachment(announcementId) {
  return apiClient.get(`/admin/announcements/${announcementId}/attachment`, {
    responseType: "blob",
  });
}

// Retrieve announcements created by the logged-in Proctor.
export function getProctorAnnouncements() {
  return apiClient.get("/proctor/announcements/");
}

// Publish an announcement from the logged-in Proctor.
export function publishProctorAnnouncement({
  targetType,
  academicYear,
  title,
  message,
  attachment,
}) {
  if (attachment) {
    const formData = new FormData();
    formData.append("targetType", targetType);

    if (targetType === "registration_year" && academicYear) {
      formData.append("academicYear", academicYear);
    }

    formData.append("title", title);
    formData.append("message", message);
    formData.append("attachment", attachment);

    return apiClient.post("/proctor/announcements/", formData, {
      headers: {
        "Content-Type": false,
      },
    });
  }

  const body = {
    targetType,
    title,
    message,
  };

  if (targetType === "registration_year" && academicYear) {
    body.academicYear = academicYear;
  }

  return apiClient.post("/proctor/announcements/", body);
}

// Download an attachment from an announcement created by this Proctor.
export function downloadProctorAnnouncementAttachment(announcementId) {
  return apiClient.get(
    `/proctor/announcements/${encodeURIComponent(announcementId)}/attachment`,
    { responseType: "blob" }
  );
}