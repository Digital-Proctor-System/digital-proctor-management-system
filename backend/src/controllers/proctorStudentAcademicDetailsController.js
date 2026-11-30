const pool = require("../config/database");

const {
  getStudentAcademicDetails,
} = require("../services/studentAcademicDetails/studentAcademicDetailsService");

// Get academic details of a student allocated to the logged-in Proctor.
async function getProctorStudentAcademicDetails(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID.",
      });
    }

    // Verify that the student belongs to this Proctor's active allocation.
    const [allocation] = await pool.execute(
      `SELECT 1
       FROM proctors p
       INNER JOIN proctor_group_assignments pga
         ON pga.proctor_id = p.proctor_id
         AND pga.end_date IS NULL
         AND pga.start_date <= CURRENT_DATE
       INNER JOIN proctor_groups pg
         ON pg.group_id = pga.group_id
       INNER JOIN group_memberships gm
         ON gm.group_id = pg.group_id
         AND gm.end_date IS NULL
         AND gm.start_date <= CURRENT_DATE
       WHERE p.user_id = ?
         AND gm.student_id = ?
       LIMIT 1`,
      [req.user.userId, studentId]
    );

    if (allocation.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found in your allocated group.",
      });
    }

    const academicDetails = await getStudentAcademicDetails(studentId);

    return res.status(200).json({
      success: true,
      data: academicDetails,
    });
  } catch (error) {
    console.error("Get Proctor student academic details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve student academic details.",
    });
  }
}

module.exports = {
  getProctorStudentAcademicDetails,
};
