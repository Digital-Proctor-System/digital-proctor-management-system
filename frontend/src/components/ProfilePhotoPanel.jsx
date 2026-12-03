import { useRef, useState } from "react";
import { uploadMyProfilePhoto } from "../api/profilePhotoApi";
import { useAuth } from "../context/AuthContext";
import ProfileAvatar from "./ProfileAvatar";
import "./ProfilePhotoPanel.css";

function ProfilePhotoPanel() {
  const { user, refreshProfilePhoto } = useAuth();

  const fileInputRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("The photo must not exceed 2 MB.");
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);

      const response = await uploadMyProfilePhoto(file);

      refreshProfilePhoto();

      setSuccess(
        response.data?.message || "Profile photo updated successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to upload the profile photo."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <section className="panel profile-photo-panel">
      <div className="profile-photo-preview">
        <ProfileAvatar username={user?.username} />
      </div>

      <div className="profile-photo-content">
        <h3>Profile Photo</h3>

        <p>
          Upload a photo to display beside your username in the sidebar.
          JPG, PNG, and WebP formats are supported, up to 2 MB.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          hidden
        />

        <button
          type="button"
          className="button button-primary"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Uploading..." : "Upload / Change Photo"}
        </button>

        {error && <p className="profile-photo-error">{error}</p>}

        {success && <p className="profile-photo-success">{success}</p>}
      </div>
    </section>
  );
}

export default ProfilePhotoPanel;