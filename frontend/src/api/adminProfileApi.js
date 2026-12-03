import apiClient from "./client";

// Retrieve the logged-in Admin's profile.
export function getAdminProfile() {
  return apiClient.get("/admin/profile");
}

// Update the logged-in Admin's profile.
export function updateAdminProfile(profileData) {
  return apiClient.put("/admin/profile", profileData);
}