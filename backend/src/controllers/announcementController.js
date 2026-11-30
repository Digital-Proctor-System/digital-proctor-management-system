const path = require("path");
const fs = require("fs");

const {
  createAnnouncement,
  getMyAnnouncements,
  getMyCreatedAnnouncements,
  getStudentAnnouncementAttachment,
  getMyCreatedAnnouncementAttachment,
} = require("../services/announcements/announcementService");


// Admin or Proctor publishes an announcement.
async function publishAnnouncement(req, res) {
  try {
    const announcement = await createAnnouncement(
      req.user.userId,
      req.user.role,
      req.body,
      req.file
    );

    return res.status(201).json({
      message: "Announcement published successfully.",
      announcement,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views announcements intended for them.
async function getStudentAnnouncements(req, res) {
  try {
    const announcements = await getMyAnnouncements(req.user.userId);

    return res.status(200).json({ announcements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student downloads an attachment from an announcement they can access.
async function downloadAnnouncementAttachment(req, res) {
  try {
    const attachment = await getStudentAnnouncementAttachment(
      req.user.userId,
      req.params.announcementId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Announcement attachment not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/announcements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.attachment_path
    );

    // Ensure the requested file is inside the announcements folder.
    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Announcement attachment not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Announcement attachment file not found.",
      });
    }

    return res.download(filePath, attachment.attachment_name);
  } catch (error) {
    console.error("Announcement attachment download error:", error);

    return res.status(500).json({
      message: "Unable to download announcement attachment.",
    });
  }
}

// Admin or Proctor downloads an attachment from an announcement they created.
async function downloadCreatedAnnouncementAttachment(req, res) {
  try {
    const attachment = await getMyCreatedAnnouncementAttachment(
      req.user.userId,
      req.params.announcementId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Announcement attachment not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/announcements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.attachment_path
    );

    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Announcement attachment not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Announcement attachment file not found.",
      });
    }

    return res.download(filePath, attachment.attachment_name);
  } catch (error) {
    console.error("Publisher attachment download error:", error);

    return res.status(500).json({
      message: "Unable to download announcement attachment.",
    });
  }
}

// Admin or Proctor views announcements they created.
async function getCreatedAnnouncements(req, res) {
  try {
    const announcements = await getMyCreatedAnnouncements(req.user.userId);

    return res.status(200).json({ announcements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  publishAnnouncement,
  getStudentAnnouncements,
  getCreatedAnnouncements,
  downloadAnnouncementAttachment,
  downloadCreatedAnnouncementAttachment,
};