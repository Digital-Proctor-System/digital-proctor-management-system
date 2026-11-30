const express = require("express");

const {
  getGroupAchievementRecords,
  reviewStudentAchievement,
  downloadGroupAchievementAttachment,
} = require("../controllers/studentAchievementController");

const router = express.Router();

// View achievements submitted by an assigned group.
router.get(
  "/groups/:groupId",
  getGroupAchievementRecords
);

// Download a certificate belonging to an allocated student.
router.get(
  "/groups/:groupId/:achievementId/attachment",
  downloadGroupAchievementAttachment
);

// Verify or reject an achievement.
router.patch(
  "/:achievementId/review",
  reviewStudentAchievement
);

module.exports = router;