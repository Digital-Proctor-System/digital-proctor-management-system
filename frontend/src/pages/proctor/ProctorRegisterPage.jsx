import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getErrorMessage } from "../../api/client";
import {
  registerProctor,
  verifyProctorInvitation,
} from "../../api/proctorInvitationApi";
import { useAuth } from "../../context/AuthContext";

function ProctorRegisterPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [verification, setVerification] = useState("checking");
  const [verificationMessage, setVerificationMessage] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [registeredUsername, setRegisteredUsername] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setVerification("invalid");
      setVerificationMessage(
        "This page needs an invitation link. Ask an administrator for a new one."
      );
      return undefined;
    }

    let ignore = false;

    async function verifyToken() {
      setVerification("checking");
      setVerificationMessage("");

      try {
        const response = await verifyProctorInvitation(token);

        if (ignore) {
          return;
        }

        setExpiresAt(response.data?.data?.expiresAt || "");
        setVerification("valid");
      } catch (error) {
        if (ignore) {
          return;
        }

        setVerification("invalid");
        setVerificationMessage(
          getErrorMessage(
            error,
            "This invitation cannot be used. Ask an administrator for a new one."
          )
        );
      }
    }

    verifyToken();

    return () => {
      ignore = true;
    };
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const cleanUsername = username.trim();

    if (cleanUsername.length < 3 || cleanUsername.length > 50) {
      setFormError("Username must be between 3 and 50 characters.");
      return;
    }

    if (password.length < 8) {
      setFormError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await registerProctor({
        token,
        username: cleanUsername,
        password,
      });
      setRegisteredUsername(cleanUsername);
      setSuccessMessage(
        response.data?.message ||
          "Proctor account created successfully. You can now log in."
      );
    } catch (error) {
      setFormError(
        getErrorMessage(
          error,
          "Unable to create the Proctor account. Please try again."
        )
      );
      setSubmitting(false);
    }
  }

  async function continueToSignIn() {
    if (user) {
      await logout();
    }

    navigate("/login", { replace: true });
  }

  const expiryLabel = expiresAt ? new Date(expiresAt).toLocaleString() : "";

  return (
    <div className="login-page">
      <section className="login-card register-card">
        <p className="eyebrow">Digital Proctor Management System</p>
        <h1>Proctor registration</h1>

        {verification === "checking" ? (
          <p className="muted">Checking this invitation...</p>
        ) : null}

        {verification === "invalid" ? (
          <>
            <p className="form-error">{verificationMessage}</p>
            <p className="field-hint">
              Invitation links expire after 48 hours and can be used once.
            </p>
            <Link className="text-link" to="/login">
              Back to sign in
            </Link>
          </>
        ) : null}

        {verification === "valid" && !registeredUsername ? (
          <>
            <p className="lede">
              Choose a username and password for your proctor account.
              {expiryLabel ? ` This invitation expires on ${expiryLabel}.` : ""}
            </p>

            <form onSubmit={handleSubmit} className="form">
              {formError ? <p className="form-error">{formError}</p> : null}

              <label>
                Username
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  minLength={3}
                  maxLength={50}
                  required
                />
                <span className="field-hint">3 to 50 characters.</span>
              </label>

              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={8}
                  required
                />
                <span className="field-hint">At least 8 characters.</span>
              </label>

              <label>
                Confirm password
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  required
                />
              </label>

              <button type="submit" className="button" disabled={submitting}>
                {submitting ? "Creating account..." : "Create account"}
              </button>
            </form>
          </>
        ) : null}

        {registeredUsername ? (
          <div className="stack">
            <p className="form-success">
              {successMessage} Sign in as {registeredUsername} to complete
              your profile.
            </p>
            {user ? (
              <p className="field-hint">
                Another account is signed in on this browser. Log out before
                signing in as the new proctor.
              </p>
            ) : null}
            <button type="button" className="button" onClick={continueToSignIn}>
              {user ? "Log out and sign in" : "Sign in"}
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default ProctorRegisterPage;
