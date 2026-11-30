const {
  getStudentAcademicDetails,
} = require("../services/studentAcademicDetails/studentAcademicDetailsService");

// Get academic details of a student.
async function getStudentAcademicDetailsById(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID.",
      });
    }

    const academicDetails = await getStudentAcademicDetails(studentId);

    return res.status(200).json({
      success: true,
      data: academicDetails,
    });
  } catch (error) {
    console.error("Get admin student academic details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve student academic details.",
    });
  }
}

module.exports = {
  getStudentAcademicDetailsById,
};
