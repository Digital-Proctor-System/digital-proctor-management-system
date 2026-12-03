import apiClient from "./client";

// Retrieve official college and registration details.
export function getMyOfficialDetails() {
  return apiClient.get("/student/personal-details/official");
}

// Retrieve editable personal details.
export function getMyPersonalDetails() {
  return apiClient.get("/student/personal-details/me");
}

// Save or update personal details.
export function saveMyPersonalDetails(details) {
  return apiClient.put("/student/personal-details/me", details);
}

// Retrieve all academic semester records and attempts.
export function getMyAcademicDetails() {
  return apiClient.get("/student/academic-details/me");
}