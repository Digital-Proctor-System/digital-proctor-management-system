import { useState } from "react";
import { changePasswordRequest } from "../api/authApi";
import { getErrorMessage } from "../api/client";
import "./ChangePasswordPanel.css";

function ChangePasswordPanel() {
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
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

    setError("");
    setSuccess("");

    if (
      !formData.currentPassword ||
      !formData.newPassword ||
      !formData.confirmNewPassword
    ) {
      setError("All password fields are required.");
      return;
    }

    if (formData.newPassword.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (formData.newPassword !== formData.confirmNewPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    try {
      setSaving(true);

      const response = await changePasswordRequest(formData);

      setSuccess(
        response.data?.message || "Password changed successfully."
      );

      setFormData({
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to change your password.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel change-password-panel">
      <div className="change-password-heading">
        <h2>Change Password</h2>
        <p>
          Update your account password. Enter your current password
          before choosing a new one.
        </p>
      </div>

      <form
        className="change-password-form"
        onSubmit={handleSubmit}
      >
        <div className="change-password-field">
          <label htmlFor="current-password">Current Password</label>
          <input
            id="current-password"
            type="password"
            name="currentPassword"
            value={formData.currentPassword}
            onChange={handleChange}
            autoComplete="current-password"
            required
            disabled={saving}
          />
        </div>

        <div className="change-password-field">
          <label htmlFor="new-password">New Password</label>
          <input
            id="new-password"
            type="password"
            name="newPassword"
            value={formData.newPassword}
            onChange={handleChange}
            autoComplete="new-password"
            minLength={8}
            required
            disabled={saving}
          />
          <small>Use at least 8 characters.</small>
        </div>

        <div className="change-password-field">
          <label htmlFor="confirm-new-password">
            Confirm New Password
          </label>
          <input
            id="confirm-new-password"
            type="password"
            name="confirmNewPassword"
            value={formData.confirmNewPassword}
            onChange={handleChange}
            autoComplete="new-password"
            minLength={8}
            required
            disabled={saving}
          />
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
          {saving ? "Updating..." : "Change Password"}
        </button>
      </form>
    </section>
  );
}

export default ChangePasswordPanel;