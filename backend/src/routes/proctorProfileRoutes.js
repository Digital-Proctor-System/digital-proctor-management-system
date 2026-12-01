const express = require("express");

const {
  completeProfile,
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

// Complete the profile of the logged-in Proctor.
router.post(
  "/complete",
  authenticateToken,
  authorizeRoles("proctor"),
  completeProfile
);

module.exports = router;
