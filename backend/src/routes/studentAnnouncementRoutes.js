const express = require("express");
const router = express.Router();

const {
  getStudentAnnouncements,
  downloadAnnouncementAttachment,
} = require("../controllers/announcementController");

// Student views announcements intended for them.
router.get("/", getStudentAnnouncements);

// Student downloads an announcement attachment.
router.get(
  "/:announcementId/attachment",
  downloadAnnouncementAttachment
);

module.exports = router;
