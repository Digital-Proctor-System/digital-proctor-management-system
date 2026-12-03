import apiClient from "./client";

// Retrieve attendance for the logged-in Student's current semester
// and latest active attempt.
export function getMyCurrentAttendance() {
  return apiClient.get("/student/attendance/current");
}