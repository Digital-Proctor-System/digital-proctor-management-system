
import { useEffect, useState } from "react";
import {
  getAdminProfile,
  updateAdminProfile,
} from "../../api/adminProfileApi";
import "./AdminProfilePage.css";

function AdminProfilePage() {
  const [profile, setProfile] = useState({
    fullName: "",
    username: "",
    email: "",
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
      });

      const data = response.data.profile;

      setProfile({
        fullName: data.fullName || "",
        username: data.username || "",
        email: data.email || "",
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

        {error && (
          <p className="admin-profile-error">{error}</p>
        )}

        {success && (
          <p className="admin-profile-success">{success}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="admin-profile-save-button"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}

export default AdminProfilePage;
