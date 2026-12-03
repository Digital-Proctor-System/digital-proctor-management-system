const express = require("express");

const {
  getActiveProctorsController,
} = require("../controllers/adminProctorController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/authorizeRoles");

const router = express.Router();

// Retrieve active Proctors and their allocations (Admin only).
router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getActiveProctorsController
);

module.exports = router;