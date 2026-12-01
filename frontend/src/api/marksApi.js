import apiClient from "./client";

function buildMarksFormData({
  file,
  registrationYear,
  section,
  assessmentType,
}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("registrationYear", registrationYear);
  formData.append("section", section);
  formData.append("assessmentType", assessmentType);

  return formData;
}

export function previewAdminMarks(payload) {
  const formData = buildMarksFormData(payload);

  return apiClient.post("/admin/marks/preview", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}

export function uploadAdminMarks(payload) {
  const formData = buildMarksFormData(payload);

  return apiClient.post("/admin/marks/upload", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}
