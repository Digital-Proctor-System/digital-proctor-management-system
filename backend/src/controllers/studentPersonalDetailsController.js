const {
  getStudentIdByUserId,
  getStudentPersonalDetails,
  saveStudentPersonalDetails,
  getStudentOfficialDetails,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");


// Get the official college details of the logged-in student.
async function getMyOfficialDetails(req, res) {
  try {
    const studentId = await getStudentIdByUserId(req.user.userId);

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
      });
    }

    const details = await getStudentOfficialDetails(studentId);

    if (!details) {
      return res.status(404).json({
        message: "Official student details not found.",
      });
    }

    return res.status(200).json({
      message: "Official student details retrieved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Get official student details error:", error);

    return res.status(500).json({
      message: "Failed to retrieve official student details.",
    });
  }
}


// Get the logged-in student's personal details.
async function getMyPersonalDetails(req, res) {
  try {
    const studentId = await getStudentIdByUserId(req.user.userId);

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
      });
    }

    const details = await getStudentPersonalDetails(studentId);

    return res.status(200).json({
      message: "Personal details retrieved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Get personal details error:", error);

    return res.status(500).json({
      message: "Failed to retrieve personal details.",
    });
  }
}

// Save or update the logged-in student's personal details.
async function saveMyPersonalDetails(req, res) {
  try {
    const studentId = await getStudentIdByUserId(req.user.userId);

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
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
      message: "Personal details saved successfully.",
      data: details,
    });
  } catch (error) {
    console.error("Save personal details error:", error);

    return res.status(500).json({
      message: "Failed to save personal details.",
    });
  }
}

module.exports = {
  getMyOfficialDetails,
  getMyPersonalDetails,
  saveMyPersonalDetails,
};
