const { readSpreadsheet } = require("./spreadsheetReader");
const {
  validateStudentRows,
  validateStudentFiles,
} = require("./validateStudentRows");

// Preview one combined student spreadsheet.
async function previewStudentImport(file) {
  const { headers, rows } = await readSpreadsheet(file);

  const result = await validateStudentRows(headers, rows);

  return result;
}

// Preview multiple spreadsheets as one student intake.
async function previewStudentImportFiles(fileEntries) {
  if (!Array.isArray(fileEntries) || fileEntries.length === 0) {
    const error = new Error("No student spreadsheets were uploaded.");
    error.statusCode = 400;
    throw error;
  }

  // Read every uploaded spreadsheet.
  const spreadsheets = [];

  for (const entry of fileEntries) {
    const { headers, rows } = await readSpreadsheet(entry.file);

    spreadsheets.push({
      headers,
      rows,
      fileName: entry.file.originalname,
      mode: entry.mode,
      selectedSection: entry.selectedSection,
    });
  }

  // Validate all student records together.
  return validateStudentFiles(spreadsheets);
}

module.exports = {
  previewStudentImport,
  previewStudentImportFiles,
};
