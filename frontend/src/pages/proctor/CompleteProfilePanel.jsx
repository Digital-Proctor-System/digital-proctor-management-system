import { useState } from "react";
import { getErrorMessage } from "../../api/client";
import { completeProctorProfile } from "../../api/proctorInvitationApi";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

// The dashboard decides whether this panel is shown, using profileCompleted
// from GET /api/proctor/profile. After a save (or an "already completed"
// reply) this panel only tells the dashboard to re-read the profile.
function CompleteProfilePanel({ onProfileSaved }) {
  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function notifySaved(message) {
    if (typeof onProfileSaved === "function") {
      onProfileSaved(message);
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

      notifySaved(
        response.data?.message || "Proctor profile completed successfully."
      );
    } catch (requestError) {
      const message = getErrorMessage(
        requestError,
        "Unable to complete the Proctor profile."
      );

      if (requestError?.response?.status === 409) {
        setError(message);
        notifySaved(message);
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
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