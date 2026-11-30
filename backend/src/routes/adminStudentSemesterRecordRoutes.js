const express = require("express");

const {
  createStudentSemesterRecord,
  updateStudentSemesterRecord,
} = require("../controllers/adminStudentSemesterRecordController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("admin"));

router.post("/", createStudentSemesterRecord);
router.put("/:semesterRecordId", updateStudentSemesterRecord);

module.exports = router;
