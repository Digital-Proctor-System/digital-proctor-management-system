import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorProfile,
  updateProctorProfile,
} from "../../api/proctorApi";
import CompleteProfilePanel from "./CompleteProfilePanel";
import "./ProctorDashboard.css";
import "./ProctorProfilePage.css";
import ProfilePhotoPanel from "../../components/ProfilePhotoPanel";
import ChangePasswordPanel from "../../components/ChangePasswordPanel";

function ProfileDetails({ profile, onProfileUpdated }) {
  const [formData, setFormData] = useState({
    fullName: profile.fullName || "",
    email: profile.email || "",
    mobileNumber: profile.mobileNumber || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await updateProctorProfile({
        fullName: formData.fullName.trim(),
        email: formData.email.trim() || null,
        mobileNumber: formData.mobileNumber.trim() || null,
      });

      onProfileUpdated(response.data?.data);

      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to update your Proctor profile.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel">
      <div className="proctor-profile-heading">
        <div>
          <h2>Personal details</h2>
          <p className="proctor-profile-help">
            View and update your Proctor account information.
          </p>
        </div>

        <span className="proctor-profile-status">Profile completed</span>
      </div>

      <form
        className="proctor-profile-edit-form"
        onSubmit={handleSubmit}
      >
        <div className="proctor-profile-edit-field">
          <label htmlFor="proctor-full-name">Full name</label>
          <input
            id="proctor-full-name"
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            maxLength={150}
            required
          />
        </div>

        <div className="proctor-profile-edit-field">
          <label htmlFor="proctor-username">Username</label>
          <input
            id="proctor-username"
            type="text"
            value={profile.username || ""}
            readOnly
          />
          <small>Your username cannot be changed.</small>
        </div>

        <div className="proctor-profile-edit-field">
          <label htmlFor="proctor-email">Email address</label>
          <input
            id="proctor-email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            maxLength={255}
          />
          <small>Email address is optional.</small>
        </div>

        <div className="proctor-profile-edit-field">
          <label htmlFor="proctor-mobile">Mobile number</label>
          <input
            id="proctor-mobile"
            type="tel"
            name="mobileNumber"
            value={formData.mobileNumber}
            onChange={handleChange}
            maxLength={14}
            pattern="(\+91[- ]?)?[6-9][0-9]{9}"
            title="Enter a valid 10-digit Indian mobile number, optionally prefixed with +91."
          />
          <small>Mobile number is optional.</small>
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        {success ? (
          <p className="form-success" role="status">
            {success}
          </p>
        ) : null}

        <button
          type="submit"
          className="button button-primary"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </section>
  );
}

function ProctorProfilePage() {
  const [profileState, setProfileState] = useState({
    status: "loading",
    profile: null,
    message: "",
  });

  const [profileReload, setProfileReload] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let ignore = false;

    async function loadProfile() {
      setProfileState({
        status: "loading",
        profile: null,
        message: "",
      });

      try {
        const response = await getProctorProfile();
        const profile = response.data?.data;

        if (!profile || typeof profile !== "object") {
          throw new Error("Unexpected profile response.");
        }

        if (!ignore) {
          setProfileState({
            status: "ready",
            profile,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setProfileState({
            status: "error",
            profile: null,
            message: getErrorMessage(
              error,
              "Unable to load your Proctor profile."
            ),
          });
        }
      }
    }

    loadProfile();

    return () => {
      ignore = true;
    };
  }, [profileReload]);

  function handleProfileSaved(message) {
    setNotice(
      message || "Proctor profile completed successfully."
    );
    setProfileReload((count) => count + 1);
  }

  function handleProfileUpdated(updatedProfile) {
    setProfileState((current) => ({
        ...current,
        profile: {
        ...current.profile,
        ...updatedProfile,
        profileCompleted: true,
        },
    }));

    setNotice("Proctor profile updated successfully.");
  }

  function handleRetry() {
    setNotice("");
    setProfileReload((count) => count + 1);
  }

  const profile = profileState.profile;

  return (
    <div className="page-stack proctor-profile-page">
      <section className="panel">
        <h2>My Profile</h2>
        <p className="proctor-profile-help">
          View your registered Proctor account details and profile completion
          status.
        </p>
      </section>

      {notice ? (
        <p className="form-success" role="status">
          {notice}
        </p>
      ) : null}

      {profileState.status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading your profile...</p>
        </div>
      ) : null}

      {profileState.status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{profileState.message}</p>
          <button
            type="button"
            className="button"
            onClick={handleRetry}
          >
            Try again
          </button>
        </div>
      ) : null}

      {profileState.status === "ready" ? (
        <>
            <ProfilePhotoPanel />

            {profile.profileCompleted === true ? (
            <ProfileDetails
                profile={profile}
                onProfileUpdated={handleProfileUpdated}
            />
            ) : (
            <CompleteProfilePanel onProfileSaved={handleProfileSaved} />
            )}

            <ChangePasswordPanel />
        </>
      ) : null}
    </div>
  );
}

export default ProctorProfilePage;