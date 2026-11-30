const {
  getStudentPersonalDetails,
  saveStudentPersonalDetails,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");

// Get personal details of a selected student.
async function getStudentPersonalDetailsByAdmin(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    const details = await getStudentPersonalDetails(studentId);

    return res.status(200).json({
      message: "Student personal details retrieved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Admin get student personal details error:", error);

    return res.status(500).json({
      message: "Failed to retrieve student personal details.",
    });
  }
}

// Create or update personal details of a selected student.
async function saveStudentPersonalDetailsByAdmin(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      return res.status(400).json({
        message: "Invalid personal details data.",
      });
    }

    const details = await saveStudentPersonalDetails(
      studentId,
      req.body
    );

    return res.status(200).json({
      message: "Student personal details saved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Admin save student personal details error:", error);

    return res.status(500).json({
      message: "Failed to save student personal details.",
    });
  }
}

module.exports = {
  getStudentPersonalDetailsByAdmin,
  saveStudentPersonalDetailsByAdmin,
};
