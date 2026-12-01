import apiClient from "./client";

function buildAttendanceFormData({
  file,
  registrationYear,
  uploadScope,
  section,
}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("registrationYear", registrationYear);
  formData.append("uploadScope", uploadScope);

  if (uploadScope === "specific_section" && section) {
    formData.append("section", section);
  }

  return formData;
}

export function previewAdminAttendance(payload) {
  const formData = buildAttendanceFormData(payload);

  return apiClient.post("/admin/attendance/preview", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}

export function uploadAdminAttendance(payload) {
  const formData = buildAttendanceFormData(payload);

  return apiClient.post("/admin/attendance/upload", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}
