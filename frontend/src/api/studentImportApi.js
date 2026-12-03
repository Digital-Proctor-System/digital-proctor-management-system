import apiClient from "./client";

// Preview one combined student spreadsheet.
export function previewStudentImport(file) {
  const formData = new FormData();
  formData.append("file", file);

  return apiClient.post("/admin/student-import/preview", formData, {
    headers: {
      "Content-Type": false,
    },
  });
}

// Preview multiple spreadsheets, one for each section.
export function previewSectionStudentImports(files, sections) {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append("files", file);
  });

  formData.append("sections", JSON.stringify(sections));

  return apiClient.post(
    "/admin/student-import/preview-sections",
    formData,
    {
      headers: {
        "Content-Type": false,
      },
    }
  );
}

// Finalize student registration and Proctor allocation together.
export function finalizeStudentImport(
  academicYear,
  students,
  allocations
) {
  return apiClient.post("/admin/student-import/finalize", {
    academicYear,
    students,
    allocations,
  });
}