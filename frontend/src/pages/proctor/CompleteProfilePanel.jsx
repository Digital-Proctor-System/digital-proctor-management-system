import { useState } from "react";
import { getErrorMessage } from "../../api/client";
import { completeProctorProfile } from "../../api/proctorInvitationApi";
import { useAuth } from "../../context/AuthContext";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

function profileStorageKey(userId) {
  return `dpms-proctor-profile-completed:${userId}`;
}

function CompleteProfilePanel() {
  const { user } = useAuth();
  const storageKey = user?.userId ? profileStorageKey(user.userId) : "";

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(() => {
    if (!storageKey) {
      return false;
    }

    return window.localStorage.getItem(storageKey) === "true";
  });
  const [statusMessage, setStatusMessage] = useState(
    "Your Proctor profile is already completed."
  );
  const [savedProfile, setSavedProfile] = useState(null);

  function markCompleted() {
    setCompleted(true);

    if (storageKey) {
      window.localStorage.setItem(storageKey, "true");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const cleanName = fullName.trim();
    const cleanMobile = mobileNumber.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName === "" || cleanName.length > 150) {
      setError("Please provide a valid full name (maximum 150 characters).");
      return;
    }

    if (cleanMobile && !MOBILE_PATTERN.test(cleanMobile)) {
      setError("Please provide a valid Indian mobile number.");
      return;
    }

    if (cleanEmail && !EMAIL_PATTERN.test(cleanEmail)) {
      setError("Please provide a valid email address.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await completeProctorProfile({
        fullName: cleanName,
        mobileNumber: cleanMobile,
        email: cleanEmail,
      });

      setSavedProfile(response.data?.data || { fullName: cleanName });
      setStatusMessage(
        response.data?.message || "Proctor profile completed successfully."
      );
      markCompleted();
    } catch (requestError) {
      const message = getErrorMessage(
        requestError,
        "Unable to complete the Proctor profile."
      );

      if (requestError?.response?.status === 409) {
        setSavedProfile(null);
        setStatusMessage(message);
        markCompleted();
        setError("");
        setSubmitting(false);
        return;
      }

      setError(message);
      setSubmitting(false);
    }
  }

  if (completed) {
    return (
      <section className="panel">
        <h2>Proctor profile</h2>
        <p className="form-success">{statusMessage}</p>
        {savedProfile?.fullName ? (
          <dl className="detail-list">
            <div>
              <dt>Full name</dt>
              <dd>{savedProfile.fullName}</dd>
            </div>
            <div>
              <dt>Mobile number</dt>
              <dd>{savedProfile.mobileNumber || "Not provided"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                {savedProfile.email ||
                  "Unchanged. An invitation email already on the account is kept."}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Complete your profile</h2>
      <p>
        Full name is required before the rest of the proctor workspace is
        ready. Mobile number and email are optional. Leave email blank to keep
        an address already saved from the invitation.
      </p>

      <form onSubmit={handleSubmit} className="form">
        {error ? <p className="form-error">{error}</p> : null}

        <label>
          Full name
          <input
            type="text"
            name="fullName"
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            maxLength={150}
            required
          />
        </label>

        <label>
          Mobile number
          <span className="field-hint">Optional. Indian mobile number.</span>
          <input
            type="tel"
            name="mobileNumber"
            autoComplete="tel"
            value={mobileNumber}
            onChange={(event) => setMobileNumber(event.target.value)}
            placeholder="9876543210"
          />
        </label>

        <label>
          Email
          <span className="field-hint">Optional. You can add or update it.</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <button type="submit" className="button" disabled={submitting}>
          {submitting ? "Saving profile..." : "Save profile"}
        </button>
      </form>
    </section>
  );
}

export default CompleteProfilePanel;
