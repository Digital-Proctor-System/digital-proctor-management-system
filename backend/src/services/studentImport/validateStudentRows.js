const { mapHeaders } = require("./headerMapper");
const { mapRow } = require("./rowMapper");
const { validateStudentRecord } = require("./validateStudent");
const { validateDuplicateStudents } = require("./duplicateValidator");
const { validateDatabaseDuplicates } = require("./databaseDuplicateValidator");

function normalizeSection(value) {
  return String(value ?? "").trim().toLowerCase();
}

// Validate student records from one or more spreadsheets.
async function validateStudentFiles(files) {
  const processedRecords = [];
  let nextRecordId = 1;

  for (const file of files) {
    const mode = file.mode || "combined";
    const selectedSection = file.selectedSection?.trim() || "";

    if (mode === "separate" && !selectedSection) {
      const error = new Error(
        "A section name is required for every separately uploaded spreadsheet."
      );
      error.statusCode = 400;
      throw error;
    }

    const columnIndexes = mapHeaders(file.headers, {
      requireSection: mode === "combined",
    });

    const hasSectionColumn =
      Object.prototype.hasOwnProperty.call(
        columnIndexes,
        "section"
      );

    file.rows.forEach((row, index) => {
      const rowNumber = index + 2;
      const student = mapRow(row, columnIndexes);

      const sectionErrors = [];

      // Assign the Admin-selected section before validation
      // when the separate spreadsheet has no Section column.
      if (mode === "separate" && !hasSectionColumn) {
        student.section = selectedSection;
      }

      // Verify the uploaded section against the Admin's selection.
      if (
        mode === "separate" &&
        hasSectionColumn &&
        normalizeSection(student.section) !==
          normalizeSection(selectedSection)
      ) {
        sectionErrors.push(
          "Section in the spreadsheet does not match the section selected by the Admin."
        );
      }

      // Validate after assigning the section where necessary.
      const result = validateStudentRecord(student);

      processedRecords.push({
        recordId: nextRecordId++,
        fileName: file.fileName || "Student spreadsheet",
        rowNumber,
        student: result.student,
        errors: [...result.errors, ...sectionErrors],
        warnings: result.warnings,
      });
    });
  }

  // Detect duplicates across all uploaded files.
  const duplicateErrors = validateDuplicateStudents(
    processedRecords
  );

  const databaseDuplicateErrors =
    await validateDatabaseDuplicates(processedRecords);

  const validRecords = [];
  const invalidRecords = [];

  processedRecords.forEach((record) => {
    const errors = [
      ...record.errors,
      ...(duplicateErrors.get(record.recordId) || []),
      ...(databaseDuplicateErrors.get(record.recordId) || []),
    ];

    const previewRecord = {
      recordId: record.recordId,
      fileName: record.fileName,
      rowNumber: record.rowNumber,
      student: record.student,
    };

    if (errors.length === 0) {
      validRecords.push({
        ...previewRecord,
        warnings: record.warnings,
      });
    } else {
      invalidRecords.push({
        ...previewRecord,
        errors,
        warnings: record.warnings,
      });
    }
  });

  const sections = [
    ...new Set(
      processedRecords
        .map((record) => record.student.section)
        .filter(
          (section) =>
            section !== null &&
            section !== undefined &&
            String(section).trim() !== ""
        )
        .map((section) => String(section).trim())
    ),
  ];

  return {
    sections,
    validRecords,
    invalidRecords,
    summary: {
      totalRows: processedRecords.length,
      validRows: validRecords.length,
      invalidRows: invalidRecords.length,
      warningRows: processedRecords.filter(
        (record) => record.warnings.length > 0
      ).length,
      totalWarnings: processedRecords.reduce(
        (total, record) => total + record.warnings.length,
        0
      ),
    },
  };
}

// Preserve the existing single-spreadsheet workflow.
async function validateStudentRows(headers, rows) {
  return validateStudentFiles([
    {
      headers,
      rows,
      mode: "combined",
    },
  ]);
}

module.exports = {
  validateStudentRows,
  validateStudentFiles,
};
