const {
  getStudentIdByUserId,
} = require("../services/studentPersonalDetails/studentPersonalDetailsService");

const {
  getStudentSemesterMarks,
} = require("../services/marks/marksRetrievalService");

// Student views marks for a selected semester.
async function getMySemesterMarks(req, res) {
  try {
    const studentId = await getStudentIdByUserId(
      req.user.userId
    );

    if (!studentId) {
      return res.status(404).json({
        message: "Student profile not found.",
      });
    }

    const { semesterNumber } = req.params;

    if (
      !/^[1-8]$/.test(semesterNumber)
    ) {
      return res.status(400).json({
        message: "Invalid semester number.",
      });
    }

    const marks = await getStudentSemesterMarks(
      studentId,
      semesterNumber
    );

    return res.status(200).json({
      semesterNumber: Number(semesterNumber),
      attempts: marks,
    });
  } catch (error) {
    console.error("Student marks retrieval error:", error);

    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  getMySemesterMarks,
};
