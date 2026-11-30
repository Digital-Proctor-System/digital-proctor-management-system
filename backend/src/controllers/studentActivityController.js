const path = require("path");
const fs = require("fs");

const {
  createActivity,
  getMyActivities,
  getGroupActivities,
  reviewActivity,
  getStudentActivityAttachment,
  getGroupActivityAttachment,
} = require("../services/studentActivities/studentActivityService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

// Student submits an activity.
async function submitActivity(req, res) {
  try {
    const activity = await createActivity(
      req.user.userId,
      {
        ...req.body,
        attachmentPath: req.file
          ? `uploads/activities/${req.file.filename}`
          : null,
      }
    );

    return res.status(201).json({
      message: "Activity submitted successfully.",
      activity,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views their activities.
async function getMyActivityRecords(req, res) {
  try {
    const activities = await getMyActivities(req.user.userId);

    return res.status(200).json({ activities });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views activities submitted by their assigned group.
async function getGroupActivityRecords(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const activities = await getGroupActivities(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ activities });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor verifies or rejects an activity.
async function reviewStudentActivity(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const {
      groupId,
      verificationStatus,
      proctorFeedback,
    } = req.body;

    const result = await reviewActivity({
      activityId: req.params.activityId,
      proctorId,
      groupId,
      verificationStatus,
      proctorFeedback,
    });

    return res.status(200).json({
      message: "Activity reviewed successfully.",
      activity: result,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student downloads their own activity attachment.
async function downloadStudentActivityAttachment(req, res) {
  try {
    const attachment = await getStudentActivityAttachment(
      req.user.userId,
      req.params.activityId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Activity attachment not found.",
      });
    }

    const filePath = path.resolve(
      process.cwd(),
      attachment.attachment_path
    );

    const uploadDirectory = path.resolve(
      process.cwd(),
      "uploads/activities"
    );

    if (
      !filePath.startsWith(uploadDirectory + path.sep) ||
      !fs.existsSync(filePath)
    ) {
      return res.status(404).json({
        message: "Attachment file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor downloads an attachment from their assigned group.
async function downloadGroupActivityAttachment(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const attachment = await getGroupActivityAttachment(
      proctorId,
      req.params.groupId,
      req.params.activityId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Activity attachment not found.",
      });
    }

    const filePath = path.resolve(
      process.cwd(),
      attachment.attachment_path
    );

    const uploadDirectory = path.resolve(
      process.cwd(),
      "uploads/activities"
    );

    if (
      !filePath.startsWith(uploadDirectory + path.sep) ||
      !fs.existsSync(filePath)
    ) {
      return res.status(404).json({
        message: "Attachment file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  submitActivity,
  getMyActivityRecords,
  getGroupActivityRecords,
  reviewStudentActivity,
  downloadStudentActivityAttachment,
  downloadGroupActivityAttachment,
};
