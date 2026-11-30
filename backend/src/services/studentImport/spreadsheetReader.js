const ExcelJS = require("exceljs");
const { parse } = require("csv-parse/sync");
const path = require("path");

// Read an uploaded CSV or XLSX file.
async function readSpreadsheet(file) {
  if (!file || !file.buffer) {
    const error = new Error("No file was uploaded.");
    error.statusCode = 400;
    throw error;
  }

  const extension = path.extname(file.originalname).toLowerCase();

  let headers;
  let rows;

  if (extension === ".csv") {
    let records;

    try {
      records = parse(file.buffer, {
        skip_empty_lines: true,
        trim: true,
        bom: true,
      });
    } catch (error) {
      const fileError = new Error(
        "The uploaded CSV file is malformed or contains invalid formatting."
      );

      fileError.statusCode = 400;
      throw fileError;
    }

    if (records.length === 0) {
      const error = new Error("The CSV file is empty.");
      error.statusCode = 400;
      throw error;
    }

    headers = records[0];
    rows = records.slice(1);

  } else if (extension === ".xlsx") {
    const workbook = new ExcelJS.Workbook();

    try {
      await workbook.xlsx.load(file.buffer);
    } catch (error) {
      const fileError = new Error(
        "The uploaded XLSX file is invalid or corrupted."
      );

      fileError.statusCode = 400;
      throw fileError;
    }

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      const error = new Error("The Excel file contains no worksheets.");
      error.statusCode = 400;
      throw error;
    }

    headers = worksheet.getRow(1).values.slice(1);
    rows = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        rows.push(row.values.slice(1));
      }
    });

  } else {
    const error = new Error("Only CSV and XLSX files are supported.");
    error.statusCode = 400;
    throw error;
  }

  if (!headers || headers.length === 0) {
    const error = new Error(
      "The spreadsheet does not contain column headers."
    );

    error.statusCode = 400;
    throw error;
  }

  if (rows.length === 0) {
    const error = new Error(
      "The spreadsheet does not contain student records."
    );

    error.statusCode = 400;
    throw error;
  }

  return {
    headers,
    rows,
  };
}

module.exports = {
  readSpreadsheet,
};