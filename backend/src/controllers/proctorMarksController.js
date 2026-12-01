const pool = require("../config/database");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

const {
  getProctorGroupMarks,
} = require("../services/marks/proctorMarksRetrievalService");

// Proctor views marks for students in their assigned group.
async function getProctorGroupMarksController(req, res) {
  try {
    const proctorId = await getProctorIdByUserId(req.user.userId);

    if (!proctorId) {
      return res.status(404).json({
        message: "Proctor profile not found.",
      });
    }

    const { groupId, semesterNumber } = req.params;

    if (!/^[1-8]$/.test(semesterNumber)) {
      return res.status(400).json({
        message: "Invalid semester number.",
      });
    }

    const [assignments] = await pool.execute(
      `SELECT assignment_id
       FROM proctor_group_assignments
       WHERE proctor_id = ?
         AND group_id = ?
         AND end_date IS NULL
         AND start_date <= CURRENT_DATE
       LIMIT 1`,
      [proctorId, groupId]
    );

    if (assignments.length === 0) {
      return res.status(403).json({
        message: "You are not assigned to this Proctor group.",
      });
    }

    const students = await getProctorGroupMarks(
      groupId,
      Number(semesterNumber)
    );

    return res.status(200).json({
      groupId: Number(groupId),
      semesterNumber: Number(semesterNumber),
      students,
    });
  } catch (error) {
    console.error("Get Proctor group marks error:", error);

    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  getProctorGroupMarksController,
};
