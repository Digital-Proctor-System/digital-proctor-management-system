const express = require("express");

const {
  login,
  getCurrentUser,
  logout,
} = require("../controllers/authController");

const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

// Admin login endpoint.
router.post("/login", login);

// Retrieve the currently authenticated user's information.
router.get("/me", authenticateToken, getCurrentUser);

// Log out the current user.
router.post("/logout", logout);

module.exports = router;