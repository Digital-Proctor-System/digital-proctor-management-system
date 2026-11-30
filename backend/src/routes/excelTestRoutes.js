const express = require("express");
const ExcelJS = require("exceljs");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.post("/", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        status: "error",
        message: "No file was uploaded.",
      });
    }

    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.load(req.file.buffer);

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      return res.status(400).json({
        status: "error",
        message: "The Excel file contains no worksheets.",
      });
    }

    const headers = worksheet.getRow(1).values.slice(1);

    const rows = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1 && rows.length < 3) {
        rows.push(row.values.slice(1));
      }
    });

    return res.status(200).json({
      status: "success",
      worksheetName: worksheet.name,
      headers: headers,
      sampleRows: rows,
    });

  } catch (error) {
    console.error("Excel parsing failed:", error.message);

    return res.status(400).json({
      status: "error",
      message: "Unable to read the Excel file.",
    });
  }
});

module.exports = router;