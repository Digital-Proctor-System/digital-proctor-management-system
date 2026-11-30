import axios from "axios";

// The API uses an httpOnly cookie. The browser must send that cookie
// with every request. The Vite proxy makes /api same-origin in development.
const apiClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Read the message the backend already returns, when it has one.
export function getErrorMessage(error, fallback) {
  const message = error?.response?.data?.message;

  if (typeof message === "string" && message.trim() !== "") {
    return message;
  }

  return fallback;
}

export default apiClient;
