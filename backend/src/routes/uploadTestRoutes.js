const express = require("express");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.post(
  "/",
  upload.single("file"),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        status: "error",
        message: "No file was uploaded.",
      });
    }

    res.status(200).json({
      status: "success",
      message: "File received successfully.",
      file: {
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
  }
);

module.exports = router;
