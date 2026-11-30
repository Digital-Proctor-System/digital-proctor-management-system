const express = require("express");

const {
  getMyPersonalDetails,
  saveMyPersonalDetails,
} = require("../controllers/studentPersonalDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

// Get the logged-in student's personal details.
router.get(
  "/me",
  authenticateToken,
  authorizeRoles("student"),
  getMyPersonalDetails
);

// Create or update the logged-in student's personal details.
router.put(
  "/me",
  authenticateToken,
  authorizeRoles("student"),
  saveMyPersonalDetails
);

module.exports = router;
