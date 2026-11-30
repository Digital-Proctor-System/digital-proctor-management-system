import apiClient from "./client";

export function loginRequest(username, password) {
  return apiClient.post("/auth/login", { username, password });
}

export function currentUserRequest() {
  return apiClient.get("/auth/me");
}

export function logoutRequest() {
  return apiClient.post("/auth/logout");
}
