const {
  createClubDetail,
  getMyClubDetails,
  getGroupClubDetails,
  reviewClubDetail,
} = require("../services/studentClubs/studentClubService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

// Student submits club details.
async function submitClubDetail(req, res) {
  try {
    const clubDetail = await createClubDetail(
      req.user.userId,
      req.body
    );

    return res.status(201).json({
      message: "Club details submitted successfully.",
      clubDetail,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Student views their club details.
async function getMyClubDetailRecords(req, res) {
  try {
    const clubDetails = await getMyClubDetails(req.user.userId);

    return res.status(200).json({ clubDetails });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor views club details submitted by their assigned group.
async function getGroupClubDetailRecords(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const clubDetails = await getGroupClubDetails(
      proctorId,
      req.params.groupId
    );

    return res.status(200).json({ clubDetails });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Proctor verifies or rejects a club detail.
async function reviewStudentClubDetail(req, res) {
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

    const result = await reviewClubDetail({
      clubDetailId: req.params.clubDetailId,
      proctorId,
      groupId,
      verificationStatus,
      proctorFeedback,
    });

    return res.status(200).json({
      message: "Club details reviewed successfully.",
      clubDetail: result,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  submitClubDetail,
  getMyClubDetailRecords,
  getGroupClubDetailRecords,
  reviewStudentClubDetail,
};
