
const {
  handoverProctor,
} = require("../services/proctorAllocation/proctorHandoverService");

// Transfer an existing group to a replacement Proctor.
async function handoverProctorController(req, res) {
  try {
    const {
      academicYear,
      groupId,
      newProctorId,
      handoverReason,
    } = req.body;

    if (
      !academicYear ||
      !groupId ||
      !newProctorId ||
      !handoverReason
    ) {
      return res.status(400).json({
        message:
          "Academic year, group, replacement Proctor, and handover reason are required.",
      });
    }

    const result = await handoverProctor({
      academicYear,
      groupId,
      newProctorId,
      handoverReason,
      adminUserId: req.user.userId,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Proctor handover error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Unable to complete Proctor handover.",
    });
  }
}

module.exports = {
  handoverProctorController,
};
