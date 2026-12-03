const {
  getRegistrationYears,
  getRegistrationYearDeletionPreview,
} = require("../services/registrationYears/registrationYearService");

const {
  deleteRegistrationYear,
} = require("../services/registrationYears/registrationYearDeletionService");

// List all registered academic years.
async function getRegistrationYearsController(req, res) {
  try {
    const years = await getRegistrationYears();

    return res.status(200).json({
      success: true,
      data: years,
    });
  } catch (error) {
    console.error("Get registration years error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to retrieve registration years.",
    });
  }
}

// Preview the records affected by deleting a registration year.
async function getRegistrationYearDeletionPreviewController(req, res) {
  try {
    const preview = await getRegistrationYearDeletionPreview(
      req.params.intakeId
    );

    return res.status(200).json({
      success: true,
      data: preview,
    });
  } catch (error) {
    console.error("Registration year deletion preview error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to generate registration year deletion preview.",
    });
  }
}

// Permanently delete a registration year after typed confirmation.
async function deleteRegistrationYearController(req, res) {
  try {
    const result = await deleteRegistrationYear(
      req.params.intakeId,
      req.body?.confirmation
    );

    return res.status(200).json({
      success: true,
      message: `Registration year ${result.academicYear} deleted successfully.`,
      data: result,
    });
  } catch (error) {
    console.error("Registration year deletion error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to delete registration year.",
    });
  }
}

module.exports = {
  getRegistrationYearsController,
  getRegistrationYearDeletionPreviewController,
  deleteRegistrationYearController,
};