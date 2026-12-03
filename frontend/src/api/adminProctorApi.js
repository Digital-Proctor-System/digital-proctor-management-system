import apiClient from "./client";

// Retrieve active Proctors and their current allocations.
export function getAdminProctors() {
  return apiClient.get("/admin/proctors");
}