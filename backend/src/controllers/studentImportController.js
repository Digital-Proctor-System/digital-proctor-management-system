const {
  finalizeStudentIntake,
} = require("../services/studentImport/finalizeStudentIntake");

// Finalize student registration for an academic year.
async function finalizeStudentImport(req, res) {
  try {
    const { academicYear, students, allocations } = req.body;

    // Use the authenticated Admin's user ID.
    const adminUserId = req.user.userId;

    const result = await finalizeStudentIntake({
      academicYear,
      adminUserId,
      students,
      allocations,
    });

    return res.status(200).json({
      status: "success",
      message: "Student registration finalized successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Student import finalization failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message:
        error.statusCode && error.statusCode < 500
          ? error.message
          : "An unexpected error occurred while finalizing student registration.",
      ...(error.details ? { details: error.details } : {}),
    });
  }
}

module.exports = {
  finalizeStudentImport,
};
