const {
  getAllocationOptions,
  allocateProctors,
  getSavedAllocations,
  getFinalizedRegistrationYears,
} = require("../services/proctorAllocation/proctorAllocationService");

// Get sections and available Proctors for an academic year.
async function getAllocationOptionsController(req, res) {
  try {
    const { academicYear } = req.query;

    if (!academicYear) {
      return res.status(400).json({
        message: "Academic year is required.",
      });
    }

    const result = await getAllocationOptions(academicYear);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get allocation options error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Unable to retrieve Proctor allocation options.",
    });
  }
}

// Create Proctor groups and allocate students.
async function allocateProctorsController(req, res) {
  try {
    const { academicYear, allocations } = req.body;

    if (!academicYear || !Array.isArray(allocations)) {
      return res.status(400).json({
        message: "Academic year and Proctor allocations are required.",
      });
    }

    const result = await allocateProctors({
      academicYear,
      allocations,
      adminUserId: req.user.userId,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error("Proctor allocation error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Unable to allocate Proctors and students.",
    });
  }
}

async function getSavedAllocationsController(req, res) {
  try {
    const { academicYear } = req.query;

    if (!academicYear) {
      return res.status(400).json({
        message: "Academic year is required.",
      });
    }

    const result = await getSavedAllocations(academicYear);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get saved allocations error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Unable to retrieve saved Proctor allocations.",
    });
  }
}

// Retrieve all finalized registration years.
async function getFinalizedRegistrationYearsController(req, res) {
  try {
    const result = await getFinalizedRegistrationYears();

    return res.status(200).json({
      registrationYears: result,
    });
  } catch (error) {
    console.error("Get finalized registration years error:", error);

    return res.status(500).json({
      message: "Unable to retrieve registration years.",
    });
  }
}

module.exports = {
  getAllocationOptionsController,
  allocateProctorsController,
  getSavedAllocationsController,
  getFinalizedRegistrationYearsController,
};
