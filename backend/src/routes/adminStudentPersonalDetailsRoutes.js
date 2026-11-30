const express = require("express");

const {
  getStudentPersonalDetailsByAdmin,
  saveStudentPersonalDetailsByAdmin,
} = require("../controllers/adminStudentPersonalDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("admin"));

router.get(
  "/:studentId",
  getStudentPersonalDetailsByAdmin
);

router.put(
  "/:studentId",
  saveStudentPersonalDetailsByAdmin
);

module.exports = router;
