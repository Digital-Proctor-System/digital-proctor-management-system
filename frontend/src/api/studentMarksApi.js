import apiClient from "./client";

// Retrieve all marks attempts for the selected semester.
export function getMySemesterMarks(semesterNumber) {
  return apiClient.get(
    `/student/marks/semesters/${encodeURIComponent(semesterNumber)}`
  );
}