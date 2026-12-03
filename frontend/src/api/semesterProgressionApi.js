import apiClient from "./client";

// Retrieve students eligible for progression in one assigned group and semester.
export function getEligibleSemesterStudents(groupId, semesterNumber) {
  return apiClient.get(
    `/proctor/semester-progression/groups/${encodeURIComponent(
      groupId
    )}/semesters/${encodeURIComponent(semesterNumber)}/students`
  );
}

// Submit individual student outcomes across one or more groups atomically.
export function submitBulkSemesterProgression(submissions) {
  return apiClient.post(
    "/proctor/semester-progression/completion/bulk",
    { submissions }
  );
}

// Retrieve the details of a completed progression batch.
export function getSemesterCompletionDetails(batchId) {
  return apiClient.get(
    `/proctor/semester-progression/completion/${encodeURIComponent(
      batchId
    )}`
  );
}