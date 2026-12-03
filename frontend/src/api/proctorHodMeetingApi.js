import apiClient from "./client";

// Retrieve HOD meeting history for one assigned group.
export function getProctorGroupHodMeetings(groupId) {
  return apiClient.get(
    `/proctor/meetings/groups/${encodeURIComponent(groupId)}/hod`
  );
}

// Record a completed HOD meeting.
export function createProctorHodMeeting({
  groupId,
  semesterNumber,
  meetingDate,
  discussionDetails,
}) {
  return apiClient.post("/proctor/meetings/hod", {
    groupId,
    semesterNumber,
    meetingDate,
    discussionDetails,
  });
}