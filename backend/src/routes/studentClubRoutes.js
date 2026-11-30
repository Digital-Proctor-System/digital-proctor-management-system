const express = require("express");

const {
  submitClubDetail,
  getMyClubDetailRecords,
} = require("../controllers/studentClubController");

const router = express.Router();

// Student submits club details.
router.post("/", submitClubDetail);

// Student views their club details.
router.get("/", getMyClubDetailRecords);

module.exports = router;
