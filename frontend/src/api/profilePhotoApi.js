import apiClient from "./client";

// Retrieve the logged-in user's profile photo.
export function getMyProfilePhoto() {
  return apiClient.get("/profile/photo", {
    responseType: "blob",
  });
}

// Upload or replace the logged-in user's profile photo.
export function uploadMyProfilePhoto(photoFile) {
  const formData = new FormData();
  formData.append("photo", photoFile);

  return apiClient.post("/profile/photo", formData);
}