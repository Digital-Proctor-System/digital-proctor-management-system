const path = require("path");
const fs = require("fs");

const {
  getProfilePhotoPath,
  updateProfilePhotoPath,
} = require("../services/profilePhoto/profilePhotoService");

const uploadDirectory = path.resolve(
  __dirname,
  "../../uploads/profile-photos"
);

function isValidImageSignature(buffer, extension) {
  if (extension === ".jpg" || extension === ".jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (extension === ".png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
  }

  if (extension === ".webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

async function removeStoredPhoto(photoPath) {
  if (!photoPath) return;

  const filePath = path.resolve(__dirname, "../../", photoPath);

  if (!filePath.startsWith(uploadDirectory + path.sep)) {
    return;
  }

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Profile photo cleanup failed:", error.message);
    }
  }
}

// Retrieve the authenticated user's profile photo.
async function getMyProfilePhoto(req, res) {
  try {
    const photoPath = await getProfilePhotoPath(req.user.userId);

    if (!photoPath) {
      return res.status(404).json({
        success: false,
        message: "Profile photo not found.",
      });
    }

    const filePath = path.resolve(__dirname, "../../", photoPath);

    if (
      !filePath.startsWith(uploadDirectory + path.sep) ||
      !fs.existsSync(filePath)
    ) {
      return res.status(404).json({
        success: false,
        message: "Profile photo file not found.",
      });
    }

    res.set("Cache-Control", "private, no-store");

    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        return res.status(500).json({
          success: false,
          message: "Unable to retrieve profile photo.",
        });
      }
    });
  } catch (error) {
    console.error("Get profile photo error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to retrieve profile photo.",
    });
  }
}

// Upload or replace the authenticated user's profile photo.
async function uploadMyProfilePhoto(req, res) {
  let newPhotoPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile photo.",
      });
    }

    const extension = path.extname(req.file.originalname).toLowerCase();
    const fileBuffer = await fs.promises.readFile(req.file.path);

    if (!isValidImageSignature(fileBuffer, extension)) {
      await fs.promises.unlink(req.file.path).catch(() => {});

      return res.status(400).json({
        success: false,
        message: "The uploaded file is not a valid supported image.",
      });
    }

    newPhotoPath = `uploads/profile-photos/${req.file.filename}`;

    const { previousPath } = await updateProfilePhotoPath(
      req.user.userId,
      newPhotoPath
    );

    // Remove the previous photo only after the new path is saved.
    await removeStoredPhoto(previousPath);

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully.",
      data: {
        photoPath: newPhotoPath,
      },
    });
  } catch (error) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }

    console.error("Upload profile photo error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to update profile photo.",
    });
  }
}

module.exports = {
  getMyProfilePhoto,
  uploadMyProfilePhoto,
};