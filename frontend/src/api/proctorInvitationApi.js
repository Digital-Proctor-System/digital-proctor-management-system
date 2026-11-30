import apiClient from "./client";

// Email is optional. Omitting it creates a link the admin can copy and share.
export function createProctorInvitation(email) {
  const body = email ? { email } : {};
  return apiClient.post("/admin/proctor-invitations", body);
}

export function verifyProctorInvitation(token) {
  return apiClient.get("/proctor-registration/verify", {
    params: { token },
  });
}

export function registerProctor({ token, username, password }) {
  return apiClient.post("/proctor-registration/register", {
    token,
    username,
    password,
  });
}

export function completeProctorProfile({ fullName, mobileNumber, email }) {
  const body = { fullName };

  if (mobileNumber) {
    body.mobileNumber = mobileNumber;
  }

  if (email) {
    body.email = email;
  }

  return apiClient.post("/proctor/profile/complete", body);
}
