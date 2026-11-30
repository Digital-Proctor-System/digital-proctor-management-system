const express = require("express");
const upload = require("../middleware/uploadMiddleware");

const {
  previewStudentImport,
  previewStudentImportFiles,
} = require("../services/studentImport/studentImportService");

const {
  finalizeStudentImport,
} = require("../controllers/studentImportController");

const router = express.Router();

// Preview one combined student spreadsheet.
router.post("/preview", upload.single("file"), async (req, res) => {
  try {
    const result = await previewStudentImport(req.file);

    return res.status(200).json({
      status: "success",
      message: "Student spreadsheet validated successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Student import preview failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message: error.statusCode
        ? error.message
        : "An unexpected error occurred while processing the upload.",
    });
  }
});

// Preview multiple spreadsheets, one for each section.
router.post(
  "/preview-sections",
  upload.array("files"),
  async (req, res) => {
    try {
      let sections;

      try {
        sections = JSON.parse(req.body.sections || "[]");
      } catch {
        return res.status(400).json({
          status: "error",
          message: "Section information must be valid JSON.",
        });
      }

      if (!Array.isArray(sections) || sections.length === 0) {
        return res.status(400).json({
          status: "error",
          message: "Please provide the section names for the uploaded files.",
        });
      }

      if (sections.length !== (req.files || []).length) {
        return res.status(400).json({
          status: "error",
          message: "Each uploaded spreadsheet must have a corresponding section name.",
        });
      }

      if (
        sections.some(
          (section) =>
            typeof section !== "string" || !section.trim()
        )
      ) {
        return res.status(400).json({
          status: "error",
          message: "Every uploaded spreadsheet must have a valid section name.",
        });
      }

      const fileEntries = req.files.map((file, index) => ({
        file,
        mode: "separate",
        selectedSection: sections[index].trim(),
      }));

      const result = await previewStudentImportFiles(fileEntries);

      return res.status(200).json({
        status: "success",
        message: "Section spreadsheets validated successfully.",
        data: result,
      });
    } catch (error) {
      console.error(
        "Section spreadsheet preview failed:",
        error.message
      );

      return res.status(error.statusCode || 500).json({
        status: "error",
        message: error.statusCode
          ? error.message
          : "An unexpected error occurred while processing the uploads.",
      });
    }
  }
);

// Finalize student registration for an academic year.
router.post("/finalize", finalizeStudentImport);

// Handle errors raised by upload middleware.
router.use((error, req, res, next) => {
  console.error("Student import upload failed:", error.message);

  let statusCode = error.statusCode || 500;
  let message = error.message;

  if (error.code === "LIMIT_FILE_SIZE") {
    statusCode = 413;
    message = "File size exceeds the 5 MB limit.";
  }

  if (statusCode === 500) {
    message = "An unexpected error occurred while processing the upload.";
  }

  return res.status(statusCode).json({
    status: "error",
    message,
  });
});

module.exports = router;
