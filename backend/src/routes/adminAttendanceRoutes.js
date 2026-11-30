const express = require("express");
const router = express.Router();

const {
  previewAttendanceUpload,
  uploadAttendanceRecords,
} = require("../controllers/attendanceController");

const uploadAttendanceFile = require(
  "../middleware/attendanceUploadMiddleware"
);

// Preview uploaded attendance spreadsheet.
router.post(
  "/preview",
  uploadAttendanceFile,
  previewAttendanceUpload
);

// Save attendance records after admin confirmation.
router.post(
  "/upload",
  uploadAttendanceFile,
  uploadAttendanceRecords
);

module.exports = router;
