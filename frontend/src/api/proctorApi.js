import apiClient from "./client";

// Retrieve the logged-in Proctor's profile and completion status.
export function getProctorProfile() {
  return apiClient.get("/proctor/profile");
}

// Retrieve the active groups assigned to the logged-in Proctor.
export function getProctorGroups() {
  return apiClient.get("/proctor/groups");
}

// Retrieve the active students of one group assigned to the logged-in Proctor.
export function getProctorGroupStudents(groupId) {
  return apiClient.get(
    `/proctor/groups/${encodeURIComponent(groupId)}/students`
  );
}