
const express = require("express");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/authorizeRoles");

const {
  handoverProctorController,
} = require("../controllers/proctorHandoverController");

const router = express.Router();

// Transfer a group to a replacement Proctor.
// Only authenticated Admin users can perform handovers.
router.post(
  "/handover",
  authenticateToken,
  authorizeRoles("admin"),
  handoverProctorController
);

module.exports = router;
