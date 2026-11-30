const {
  getStudentAcademicDetails,
} = require("../services/studentAcademicDetails/studentAcademicDetailsService");

const {
  getStudentIdByUserId,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");

// Get academic details of the logged-in student.
async function getMyAcademicDetails(req, res) {
  try {
    const studentId = await getStudentIdByUserId(req.user.userId);

    if (!studentId) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found.",
      });
    }

    const academicDetails = await getStudentAcademicDetails(studentId);

    return res.status(200).json({
      success: true,
      data: academicDetails,
    });
  } catch (error) {
    console.error("Get student academic details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve academic details.",
    });
  }
}

module.exports = {
  getMyAcademicDetails,
};
