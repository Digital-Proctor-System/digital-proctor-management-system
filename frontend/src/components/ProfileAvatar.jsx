import { useEffect, useState } from "react";
import { getMyProfilePhoto } from "../api/profilePhotoApi";
import { useAuth } from "../context/AuthContext";
import "./ProfileAvatar.css";

function ProfileAvatar({ username }) {
  const { profilePhotoRevision } = useAuth();
  const [photoUrl, setPhotoUrl] = useState(null);

  const initials = String(username || "U")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    setPhotoUrl(null);

    async function loadPhoto() {
      try {
        const response = await getMyProfilePhoto();

        if (!(response.data instanceof Blob) || response.data.size === 0) {
          return;
        }

        objectUrl = URL.createObjectURL(response.data);

        if (active) {
          setPhotoUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        // No uploaded photo: display the initials fallback.
        if (active) {
          setPhotoUrl(null);
        }
      }
    }

    loadPhoto();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [profilePhotoRevision]);

  return (
    <div className="profile-avatar" aria-hidden="true">
      {photoUrl ? (
        <img src={photoUrl} alt="" />
      ) : (
        <span>{initials || "U"}</span>
      )}
    </div>
  );
}

export default ProfileAvatar;