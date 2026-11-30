const express = require("express");

const {
  getGroupClubDetailRecords,
  reviewStudentClubDetail,
} = require("../controllers/studentClubController");

const router = express.Router();

// View club details submitted by an assigned group.
router.get(
  "/groups/:groupId",
  getGroupClubDetailRecords
);

// Verify or reject a club detail.
router.patch(
  "/:clubDetailId/review",
  reviewStudentClubDetail
);

module.exports = router;
