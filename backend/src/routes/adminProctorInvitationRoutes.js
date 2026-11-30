
const express = require("express");

const {
  createInvitation,
} = require("../controllers/proctorInvitationController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/authorizeRoles");

const router = express.Router();

// Create a Proctor invitation (Admin only).
router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  createInvitation
);

module.exports = router;
