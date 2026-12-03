import { useEffect, useState } from "react";
import {
  getAdminProfile,
  updateAdminProfile,
} from "../../api/adminProfileApi";
import "./AdminProfilePage.css";
import ProfilePhotoPanel from "../../components/ProfilePhotoPanel";
import ChangePasswordPanel from "../../components/ChangePasswordPanel";

function AdminProfilePage() {
  const [profile, setProfile] = useState({
    fullName: "",
    username: "",
    email: "",
    mobileNumber: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const response = await getAdminProfile();
        const data = response.data.profile;

        setProfile({
          fullName: data.fullName || "",
          username: data.username || "",
          email: data.email || "",
          mobileNumber: data.mobileNumber || "",
        });
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load Admin profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setProfile((current) => ({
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

      const response = await updateAdminProfile({
        fullName: profile.fullName,
        email: profile.email,
        mobileNumber: profile.mobileNumber,
      });

      const data = response.data.profile;

      setProfile({
        fullName: data.fullName || "",
        username: data.username || "",
        email: data.email || "",
        mobileNumber: data.mobileNumber || "",
      });

      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update Admin profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="admin-profile-message">Loading profile...</p>;
  }

  if (error && !profile.username) {
    return <p className="admin-profile-error">{error}</p>;
  }

  return (
    <div className="admin-profile-page">
      <section className="admin-profile-heading">
        <p>View and manage your administrator account details.</p>
      </section>

      <ProfilePhotoPanel />

      <form className="admin-profile-form" onSubmit={handleSubmit}>
        <div className="admin-profile-field">
          <label htmlFor="admin-full-name">Full Name</label>
          <input
            id="admin-full-name"
            type="text"
            name="fullName"
            value={profile.fullName}
            onChange={handleChange}
            maxLength={150}
            required
          />
        </div>

        <div className="admin-profile-field">
          <label htmlFor="admin-username">Username</label>
          <input
            id="admin-username"
            type="text"
            value={profile.username}
            readOnly
          />
          <small>Your username cannot be changed.</small>
        </div>

        <div className="admin-profile-field">
          <label htmlFor="admin-email">Email Address</label>
          <input
            id="admin-email"
            type="email"
            name="email"
            value={profile.email}
            onChange={handleChange}
            maxLength={255}
            required
          />
          <small>
            This email address will be used for Proctor invitation emails.
          </small>
        </div>

        <div className="admin-profile-field">
          <label htmlFor="admin-mobile">Mobile Number</label>
          <input
            id="admin-mobile"
            type="tel"
            name="mobileNumber"
            value={profile.mobileNumber}
            onChange={handleChange}
            maxLength={14}
            pattern="(\+91[- ]?)?[6-9][0-9]{9}"
            title="Enter a valid 10-digit Indian mobile number, optionally prefixed with +91."
          />
          <small>Mobile number is optional.</small>
        </div>

        {error && <p className="admin-profile-error">{error}</p>}

        {success && <p className="admin-profile-success">{success}</p>}

        <button
          type="submit"
          disabled={saving}
          className="admin-profile-save-button"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>

      <ChangePasswordPanel />
    </div>
  );
}

export default AdminProfilePage;
