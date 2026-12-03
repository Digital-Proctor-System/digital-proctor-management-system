import apiClient from "./client";

// Retrieve interaction history for one student.
export function getStudentParentInteractions(intakeStudentId) {
  return apiClient.get(
    `/proctor/parent-interactions/students/${encodeURIComponent(
      intakeStudentId
    )}`
  );
}

// Record a parent/guardian interaction.
export function createParentInteraction({
  intakeStudentId,
  interactionDate,
  interactionMethod,
  parentName,
  discussionDetails,
  parentResponse,
  proctorRemarks,
  followUpNotes,
}) {
  return apiClient.post("/proctor/parent-interactions/", {
    intakeStudentId,
    interactionDate,
    interactionMethod,
    parentName,
    discussionDetails,
    parentResponse,
    proctorRemarks,
    followUpNotes,
  });
}