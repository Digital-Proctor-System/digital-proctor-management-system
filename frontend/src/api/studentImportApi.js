import apiClient from "./client";

// The spreadsheet is sent as multipart field "file".
// Clearing Content-Type lets the browser add the multipart boundary.
export function previewStudentImport(file) {
  const formData = new FormData();
  formData.append("file", file);

  return apiClient.post("/admin/student-import/preview", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}

export function finalizeStudentImport(academicYear, students) {
  return apiClient.post("/admin/student-import/finalize", {
    academicYear,
    students,
  });
}
