const express = require("express");

const {
  login,
  getCurrentUser,
  changePasswordController,
  logout,
} = require("../controllers/authController");

const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

// Admin login endpoint.
router.post("/login", login);

// Retrieve the currently authenticated user's information.
router.get("/me", authenticateToken, getCurrentUser);

// Change the password of the authenticated user.
router.put(
  "/change-password",
  authenticateToken,
  changePasswordController
);

// Log out the current user.
router.post("/logout", logout);

module.exports = router;