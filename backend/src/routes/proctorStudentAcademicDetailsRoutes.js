const express = require("express");

const {
  getProctorStudentAcademicDetails,
} = require("../controllers/proctorStudentAcademicDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("proctor"));

router.get("/:studentId", getProctorStudentAcademicDetails);

module.exports = router;
