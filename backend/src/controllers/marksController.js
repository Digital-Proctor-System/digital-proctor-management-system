const pool = require("../config/database");
const { uploadMarksRecords } = require("../services/marks/marksUploadService");

const {
  parseMarksSpreadsheet,
} = require("../services/marks/marksSpreadsheetReader");

const {
  validateMarksUpload,
} = require("../services/marks/marksValidationService");

// Admin previews an uploaded marks spreadsheet.
async function previewMarksUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload an Excel file.",
      });
    }

    const {
      registrationYear,
      section,
      assessmentType,
    } = req.body;

    if (!registrationYear) {
      return res.status(400).json({
        message: "Please select a registration year.",
      });
    }

    if (!section) {
      return res.status(400).json({
        message: "Please select a section.",
      });
    }

    if (!assessmentType) {
      return res.status(400).json({
        message: "Please select an assessment type.",
      });
    }

    // Read the uploaded spreadsheet.
    const parsedData = parseMarksSpreadsheet(req.file.buffer);

    // Validate students against the selected registration year.
    const validation = await validateMarksUpload({
      academicYear: registrationYear,
      section: section.trim().toUpperCase(),
      assessmentType: assessmentType.trim().toUpperCase(),
      parsedData,
    });

    return res.status(200).json({
      message: "Marks spreadsheet preview generated successfully.",
      preview: {
        registrationYear,
        section: validation.section,
        semesterNumber: validation.semesterNumber,
        assessmentType: validation.assessmentType,
        subjects: validation.subjects,
        totalStudents: validation.totalStudents,
        validStudents: validation.validStudents,
        invalidStudents: validation.invalidStudents,
        records: validation.students,
        validationErrors: validation.errors,
        warnings: validation.warnings,
        canUpload: validation.errors.length === 0,
      },
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
}


async function uploadMarksRecordsController(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload an Excel file.",
      });
    }

    const { registrationYear, section, assessmentType } = req.body;

    if (!registrationYear || !section || !assessmentType) {
      return res.status(400).json({
        message: "Registration year, section, and assessment type are required.",
      });
    }

    const parsedData = parseMarksSpreadsheet(req.file.buffer);

    const validation = await validateMarksUpload({
      academicYear: registrationYear,
      section: section.trim().toUpperCase(),
      assessmentType: assessmentType.trim().toUpperCase(),
      parsedData,
    });

    if (validation.errors.length > 0) {
      return res.status(400).json({
        message: "Marks upload contains validation errors. No marks were saved.",
        validationErrors: validation.errors,
        warnings: validation.warnings,
      });
    }

    const [admins] = await pool.execute(
      `SELECT admin_id
       FROM admins
       WHERE user_id = ?
       LIMIT 1`,
      [req.user.userId]
    );

    if (admins.length === 0) {
      return res.status(403).json({
        message: "Admin profile not found.",
      });
    }

    const result = await uploadMarksRecords({
      assessmentType: validation.assessmentType,
      validStudents: validation.students,
    });

    return res.status(200).json({
      message: "Marks uploaded successfully.",
      uploadSummary: {
        registrationYear: validation.academicYear,
        section: validation.section,
        semesterNumber: validation.semesterNumber,
        assessmentType: result.assessmentType,
        studentsUpdated: result.studentCount,
        subjectRecordsUpdated: result.subjectCount,
      },
    });
  } catch (error) {
    console.error("Marks upload error:", error);

    return res.status(400).json({
      message: error.message || "Failed to upload marks.",
    });
  }
}

module.exports = {
  previewMarksUpload,
  uploadMarksRecordsController,
};
