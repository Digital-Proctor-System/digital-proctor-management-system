const multer = require("multer");
const path = require("path");

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  const extension = path.extname(file.originalname).toLowerCase();

  if (extension !== ".xlsx" && extension !== ".xls") {
    return callback(
      new Error("Only Excel files (.xlsx and .xls) are allowed.")
    );
  }

  callback(null, true);
};

const uploadAttendanceFile = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
}).single("file");

module.exports = uploadAttendanceFile;
