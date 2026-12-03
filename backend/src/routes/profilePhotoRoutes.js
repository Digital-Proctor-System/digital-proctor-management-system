const express = require("express");

const {
  getMyProfilePhoto,
  uploadMyProfilePhoto,
} = require("../controllers/profilePhotoController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const uploadProfilePhoto = require(
  "../middleware/profilePhotoUploadMiddleware"
);

const router = express.Router();

// Retrieve the authenticated user's own profile photo.
router.get(
  "/",
  authenticateToken,
  getMyProfilePhoto
);

// Upload or replace the authenticated user's profile photo.
router.post(
  "/",
  authenticateToken,
  uploadProfilePhoto,
  uploadMyProfilePhoto
);

module.exports = router;