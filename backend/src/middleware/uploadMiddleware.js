const multer = require("multer");
const path = require("path");

const storage = multer.memoryStorage();

function fileFilter(req, file, callback) {
  const extension = path.extname(file.originalname).toLowerCase();

  const allowedExtensions = [".csv", ".xlsx"];

  if (allowedExtensions.includes(extension)) {
    return callback(null, true);
  }

  const error = new Error("Only CSV and XLSX files are allowed.");
  error.statusCode = 400;

  return callback(error);
}

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: fileFilter,
});

module.exports = upload;
