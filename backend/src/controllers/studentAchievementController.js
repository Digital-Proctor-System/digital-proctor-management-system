const path = require("path");
const fs = require("fs");

const {
  createAchievement,
  getMyAchievements,
  getGroupAchievements,
  reviewAchievement,
  getStudentAchievementAttachment,
  getGroupAchievementAttachment,
} = require("../services/studentAchievements/studentAchievementService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

// Student submits an achievement.
async function submitAchievement(req, res) {
  try {
    const achievementData = {
      ...req.body,
      attachmentPath: req.file
        ? `uploads/achievements/${req.file.filename}`
        : null,
    };

    const achievement = await createAchievement(
      req.user.userId,
      achievementData
    );

    return res.status(201).json({
      message: "Achievement submitted successfully.",
      achievement,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views their achievements.
async function getMyAchievementRecords(req, res) {
  try {
    const achievements = await getMyAchievements(req.user.userId);

    return res.status(200).json({ achievements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views achievements submitted by their assigned group.
async function getGroupAchievementRecords(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const achievements = await getGroupAchievements(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ achievements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor verifies or rejects an achievement.
async function reviewStudentAchievement(req, res) {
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

    const result = await reviewAchievement({
      achievementId: req.params.achievementId,
      proctorId,
      groupId,
      verificationStatus,
      proctorFeedback,
    });

    return res.status(200).json({
      message: "Achievement reviewed successfully.",
      achievement: result,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student downloads their own achievement certificate.
async function downloadStudentAchievementAttachment(req, res) {
  try {
    const attachment = await getStudentAchievementAttachment(
      req.user.userId,
      req.params.achievementId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Achievement certificate not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/achievements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.attachment_path
    );

    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Achievement certificate not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Achievement certificate file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    console.error("Student achievement attachment error:", error);

    return res.status(500).json({
      message: "Unable to download achievement certificate.",
    });
  }
}

// Proctor downloads a certificate belonging to an allocated student.
async function downloadGroupAchievementAttachment(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const attachment = await getGroupAchievementAttachment(
      proctorId,
      req.params.groupId,
      req.params.achievementId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Achievement certificate not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/achievements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.attachment_path
    );

    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Achievement certificate not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Achievement certificate file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    console.error("Proctor achievement attachment error:", error);

    return res.status(500).json({
      message: "Unable to download achievement certificate.",
    });
  }
}

module.exports = {
  submitAchievement,
  getMyAchievementRecords,
  getGroupAchievementRecords,
  reviewStudentAchievement,
  downloadStudentAchievementAttachment,
  downloadGroupAchievementAttachment,
};