const express = require("express");

const {
  getMyOfficialDetails,
  getMyPersonalDetails,
  saveMyPersonalDetails,
} = require("../controllers/studentPersonalDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

// Get the official college details of the logged-in student.
router.get(
  "/official",
  authenticateToken,
  authorizeRoles("student"),
  getMyOfficialDetails
);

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