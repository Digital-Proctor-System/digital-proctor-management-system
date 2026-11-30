const express = require("express");

const {
  getAllocatedStudentPersonalDetailsController,
} = require("../controllers/proctorStudentPersonalDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("proctor"));

router.get(
  "/:studentId",
  getAllocatedStudentPersonalDetailsController
);

module.exports = router;
