const {
  getAllocatedStudentPersonalDetails,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");

// View personal details of an allocated student.
async function getAllocatedStudentPersonalDetailsController(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    const details = await getAllocatedStudentPersonalDetails(
      req.user.userId,
      studentId
    );

    if (!details) {
      return res.status(404).json({
        message: "Student not found or not allocated to you.",
      });
    }

    return res.status(200).json({
      message: "Student personal details retrieved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Proctor get student personal details error:", error);

    return res.status(500).json({
      message: "Failed to retrieve student personal details.",
    });
  }
}

module.exports = {
  getAllocatedStudentPersonalDetailsController,
};
