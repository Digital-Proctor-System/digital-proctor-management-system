const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

const {
  getEligibleGroupStudents,
  createSemesterCompletionBatch,
  createSemesterCompletionBatches,
  getCompletionBatchDetails,
} = require("../services/semesterProgression/semesterCompletionService");

// Retrieve students eligible for semester completion.
async function getEligibleStudents(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        success: false,
        message: "Proctor profile not found.",
      });
    }

    const { groupId, semesterNumber } = req.params;

    const students = await getEligibleGroupStudents({
      groupId: Number(groupId),
      semesterNumber: Number(semesterNumber),
      proctorId,
    });

    return res.status(200).json({
      success: true,
      data: students,
    });
  } catch (error) {
    console.error("Get eligible semester students error:", error);

    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Unable to retrieve eligible students.",
    });
  }
}

// Submit and immediately apply semester progression outcomes.
async function submitSemesterCompletion(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        success: false,
        message: "Proctor profile not found.",
      });
    }

    const { groupId, semesterNumber, decisions } = req.body;

    const result = await createSemesterCompletionBatch({
      groupId: Number(groupId),
      semesterNumber: Number(semesterNumber),
      proctorId,
      decisions,
    });

    return res.status(201).json({
      success: true,
      message: "Semester progression submitted successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Submit semester completion error:", error);

    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Unable to submit semester progression.",
    });
  }
}

// Submit semester progression across multiple assigned groups atomically.
async function submitBulkSemesterCompletion(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        success: false,
        message: "Proctor profile not found.",
      });
    }

    const { submissions } = req.body || {};

    if (!Array.isArray(submissions) || submissions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one group progression submission is required.",
      });
    }

    const result = await createSemesterCompletionBatches({
      proctorId,
      submissions,
    });

    return res.status(201).json({
      success: true,
      message: "Semester progression submitted successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Bulk semester completion error:", error);

    return res.status(error.statusCode || 400).json({
      success: false,
      message:
        error.message ||
        "Unable to submit semester progression.",
    });
  }
}

// Retrieve the details of a submitted completion batch.
async function getSemesterCompletionDetails(req, res) {
  try {
    const batchId = Number(req.params.batchId);

    const batch = await getCompletionBatchDetails(batchId);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Semester completion batch not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: batch,
    });
  } catch (error) {
    console.error("Get semester completion details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve semester completion details.",
    });
  }
}

module.exports = {
  getEligibleStudents,
  submitSemesterCompletion,
  submitBulkSemesterCompletion,
  getSemesterCompletionDetails,
};