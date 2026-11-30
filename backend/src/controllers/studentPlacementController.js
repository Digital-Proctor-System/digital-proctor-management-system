const path = require("path");
const fs = require("fs");

const {
  getStudentPlacementAttachment,
  getGroupPlacementAttachment,
} = require("../services/studentPlacement/studentPlacementService");

const {
  createPlacementRecord,
  getMyPlacementRecords,
  getGroupPlacementRecords,
  reviewPlacementRecord,
} = require("../services/studentPlacement/studentPlacementService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

// Student submits a placement record.
async function submitPlacement(req, res) {
  try {
    const placementData = {
      ...req.body,
      offerLetterPath: req.file
        ? `uploads/placements/${req.file.filename}`
        : null,
    };

    const placement = await createPlacementRecord(
      req.user.userId,
      placementData
    );

    return res.status(201).json({
      message: "Placement record submitted successfully.",
      placement,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views their placement records.
async function getMyPlacements(req, res) {
  try {
    const placements = await getMyPlacementRecords(req.user.userId);

    return res.status(200).json({ placements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views placement records for an assigned group.
async function getGroupPlacements(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const placements = await getGroupPlacementRecords(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ placements });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor verifies or rejects a placement record.
async function reviewPlacement(req, res) {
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

    const result = await reviewPlacementRecord({
      placementRecordId: req.params.placementRecordId,
      proctorId,
      groupId,
      verificationStatus,
      proctorFeedback,
    });

    return res.status(200).json({
      message: "Placement record reviewed successfully.",
      placement: result,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student downloads their own placement offer letter.
async function downloadStudentPlacementAttachment(req, res) {
  try {
    const attachment = await getStudentPlacementAttachment(
      req.user.userId,
      req.params.placementRecordId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Placement offer letter not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/placements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.offer_letter_path
    );

    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Placement offer letter not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Placement offer letter file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    console.error("Student placement attachment error:", error);

    return res.status(500).json({
      message: "Unable to download placement offer letter.",
    });
  }
}

// Proctor downloads an offer letter belonging to an allocated student.
async function downloadGroupPlacementAttachment(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const attachment = await getGroupPlacementAttachment(
      proctorId,
      req.params.groupId,
      req.params.placementRecordId
    );

    if (!attachment) {
      return res.status(404).json({
        message: "Placement offer letter not found.",
      });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../../uploads/placements"
    );

    const filePath = path.resolve(
      __dirname,
      "../../",
      attachment.offer_letter_path
    );

    if (!filePath.startsWith(uploadDirectory + path.sep)) {
      return res.status(404).json({
        message: "Placement offer letter not found.",
      });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Placement offer letter file not found.",
      });
    }

    return res.download(filePath);
  } catch (error) {
    console.error("Proctor placement attachment error:", error);

    return res.status(500).json({
      message: "Unable to download placement offer letter.",
    });
  }
}

module.exports = {
  submitPlacement,
  getMyPlacements,
  getGroupPlacements,
  reviewPlacement,
  downloadStudentPlacementAttachment,
  downloadGroupPlacementAttachment,
};
