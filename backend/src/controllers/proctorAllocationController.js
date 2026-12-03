const {
  getAllocationOptions,
  allocateProctors,
  getSavedAllocations,
  getFinalizedRegistrationYears,
  getAdminGroupDashboardSummary,
  getAdminGroupDetails,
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

// Retrieve all current Proctor groups across finalized registration years.
async function getAdminGroupDashboardSummaryController(req, res) {
  try {
    const result = await getAdminGroupDashboardSummary();

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get Admin group dashboard summary error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to retrieve Admin group summary.",
    });
  }
}

// Retrieve details and active students of one Proctor group.
async function getAdminGroupDetailsController(req, res) {
  try {
    const rawGroupId = req.params.groupId;

    if (!/^\d+$/.test(String(rawGroupId))) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID.",
      });
    }

    const groupId = Number(rawGroupId);

    if (!Number.isSafeInteger(groupId) || groupId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID.",
      });
    }

    const result = await getAdminGroupDetails(groupId);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get Admin group details error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to retrieve Proctor group details.",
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
  getAdminGroupDashboardSummaryController,
  getAdminGroupDetailsController,
};