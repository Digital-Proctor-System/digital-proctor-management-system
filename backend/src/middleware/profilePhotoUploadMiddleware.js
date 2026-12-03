const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.join(
  __dirname,
  "../../uploads/profile-photos"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const allowedTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function fileFilter(req, file, callback) {
  const extension = path.extname(file.originalname).toLowerCase();
  const expectedMimeType = allowedTypes[extension];

  if (!expectedMimeType || file.mimetype !== expectedMimeType) {
    const error = new Error(
      "Only JPG, JPEG, PNG and WebP profile photos are allowed."
    );
    error.statusCode = 400;

    return callback(error);
  }

  callback(null, true);
}

const uploadSinglePhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },
}).single("photo");

// Handle upload errors locally so API responses remain consistent.
function uploadProfilePhoto(req, res, next) {
  uploadSinglePhoto(req, res, (error) => {
    if (error) {
      const statusCode =
        error.code === "LIMIT_FILE_SIZE"
          ? 413
          : error.statusCode || 400;

      return res.status(statusCode).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Profile photo must not exceed 2 MB."
            : error.message || "Unable to upload profile photo.",
      });
    }

    next();
  });
}

module.exports = uploadProfilePhoto;