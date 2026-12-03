const express = require("express");

const {
  completeProfile,
  updateProfile,
  getProfile,
} = require("../controllers/proctorProfileController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/authorizeRoles");

const router = express.Router();

// Retrieve the profile of the logged-in Proctor.
router.get(
  "/",
  authenticateToken,
  authorizeRoles("proctor"),
  getProfile
);

// Update the profile of the logged-in Proctor.
router.put(
  "/",
  authenticateToken,
  authorizeRoles("proctor"),
  updateProfile
);

// Complete the profile of the logged-in Proctor.
router.post(
  "/complete",
  authenticateToken,
  authorizeRoles("proctor"),
  completeProfile
);

module.exports = router;
