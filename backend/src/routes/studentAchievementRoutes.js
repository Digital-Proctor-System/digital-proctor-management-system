const express = require("express");
const router = express.Router();

const {
  submitAchievement,
  getMyAchievementRecords,
  downloadStudentAchievementAttachment,
} = require("../controllers/studentAchievementController");

const uploadAchievementDocument = require(
  "../middleware/achievementUploadMiddleware"
);

// Submit an achievement with an optional certificate.
router.post(
  "/",
  uploadAchievementDocument.single("certificate"),
  submitAchievement
);

// View own achievement records and verification status.
router.get("/", getMyAchievementRecords);

// Download own achievement certificate.
router.get(
  "/:achievementId/attachment",
  downloadStudentAchievementAttachment
);

module.exports = router;