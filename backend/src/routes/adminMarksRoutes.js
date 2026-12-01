const express = require("express");
const router = express.Router();

const {
  previewMarksUpload,
  uploadMarksRecordsController,
} = require("../controllers/marksController");

const uploadMarksFile = require("../middleware/marksUploadMiddleware");

// Preview an uploaded marks spreadsheet.
router.post("/preview", uploadMarksFile, previewMarksUpload);

// Upload validated marks into the database.
router.post("/upload", uploadMarksFile, uploadMarksRecordsController);

module.exports = router;
