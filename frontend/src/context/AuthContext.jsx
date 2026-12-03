import { createContext, useContext, useEffect, useState } from "react";
import {
  currentUserRequest,
  loginRequest,
  logoutRequest,
} from "../api/authApi";
import { getErrorMessage } from "../api/client";

const AuthContext = createContext(null);

export function homePathForRole(role) {
  if (role === "admin") {
    return "/admin";
  }

  if (role === "proctor") {
    return "/proctor";
  }

  if (role === "student") {
    return "/student";
  }

  return "/login";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profilePhotoRevision, setProfilePhotoRevision] = useState(0);

  function refreshProfilePhoto() {
    setProfilePhotoRevision((current) => current + 1);
  }

  useEffect(() => {
    let ignore = false;

    async function restoreSession() {
      try {
        const response = await currentUserRequest();
        if (!ignore) {
          setUser(response.data.user);
        }
      } catch {
        if (!ignore) {
          setUser(null);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      ignore = true;
    };
  }, []);

  async function login(username, password) {
    try {
      const response = await loginRequest(username, password);
      setUser(response.data.user);
      return { ok: true, user: response.data.user };
    } catch (error) {
      return {
        ok: false,
        message: getErrorMessage(
          error,
          "Unable to sign in. Please try again."
        ),
      };
    }
  }

  async function logout() {
    try {
      await logoutRequest();
    } catch {
      // The cookie may already be gone. Still leave the signed-in screen.
    }

    setUser(null);
  }

  const value = {
    user,
    loading,
    login,
    logout,
    profilePhotoRevision,
    refreshProfilePhoto,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
