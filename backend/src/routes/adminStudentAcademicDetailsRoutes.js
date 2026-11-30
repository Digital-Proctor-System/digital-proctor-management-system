const express = require("express");

const {
  getStudentAcademicDetailsById,
} = require("../controllers/adminStudentAcademicDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("admin"));

router.get("/:studentId", getStudentAcademicDetailsById);

module.exports = router;
