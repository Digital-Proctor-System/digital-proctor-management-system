const express = require("express");
const router = express.Router();

const {
  publishAnnouncement,
  getCreatedAnnouncements,
  downloadCreatedAnnouncementAttachment,
} = require("../controllers/announcementController");

const uploadAnnouncementDocument = require("../middleware/announcementUploadMiddleware");

// Proctor publishes an announcement.
router.post(
  "/",
  uploadAnnouncementDocument.single("attachment"),
  publishAnnouncement
);

// Proctor views announcements created by them.
router.get("/", getCreatedAnnouncements);

router.get(
  "/:announcementId/attachment",
  downloadCreatedAnnouncementAttachment
);

module.exports = router;