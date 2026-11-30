const {
  createParentInteraction,
  getStudentParentInteractions,
} = require("../services/parentInteractions/parentInteractionService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

// Record a parent/guardian interaction.
async function createInteraction(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const {
      intakeStudentId,
      interactionDate,
      interactionMethod,
      parentName,
      discussionDetails,
      parentResponse,
      proctorRemarks,
      followUpNotes,
    } = req.body;

    const interaction = await createParentInteraction({
      intakeStudentId,
      proctorId,
      interactionDate,
      interactionMethod,
      parentName,
      discussionDetails,
      parentResponse,
      proctorRemarks,
      followUpNotes,
    });

    return res.status(201).json({
      message: "Parent/guardian interaction recorded successfully.",
      interaction,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

// Retrieve interaction history for a student.
async function getStudentInteractions(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const interactions = await getStudentParentInteractions({
      intakeStudentId: req.params.intakeStudentId,
      proctorId,
    });

    return res.status(200).json({
      interactions,
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  createInteraction,
  getStudentInteractions,
};
