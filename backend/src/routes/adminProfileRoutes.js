const express = require("express");

const {
  getAdminProfileController,
  updateAdminProfileController,
} = require("../controllers/adminProfileController");

const router = express.Router();

// Retrieve the logged-in Admin's profile.
router.get("/", getAdminProfileController);

// Update the logged-in Admin's profile.
router.put("/", updateAdminProfileController);

module.exports = router;