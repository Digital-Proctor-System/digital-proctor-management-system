
const express = require("express");
const { parse } = require("csv-parse/sync");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.post("/", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        status: "error",
        message: "No file was uploaded.",
      });
    }

    const records = parse(req.file.buffer, {
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });

    if (records.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "The CSV file is empty.",
      });
    }

    const headers = records[0];

    const sampleRows = records.slice(1, 4);

    return res.status(200).json({
      status: "success",
      headers: headers,
      sampleRows: sampleRows,
    });

  } catch (error) {
    console.error("CSV parsing failed:", error.message);

    return res.status(400).json({
      status: "error",
      message: "Unable to read the CSV file.",
    });
  }
});

module.exports = router;
