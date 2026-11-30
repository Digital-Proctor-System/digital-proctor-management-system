const express = require("express");
const router = express.Router();

const {
  getGroupActivityRecords,
  reviewStudentActivity,
  downloadGroupActivityAttachment,
} = require("../controllers/studentActivityController");

// Proctor views activities submitted by their assigned group.
router.get("/groups/:groupId", getGroupActivityRecords);

// Proctor downloads an attachment belonging to their assigned group.
router.get(
  "/groups/:groupId/:activityId/attachment",
  downloadGroupActivityAttachment
);

// Proctor verifies or rejects a student activity.
router.patch("/:activityId/review", reviewStudentActivity);

module.exports = router;