const XLSX = require("xlsx");

const ROMAN_SEMESTERS = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
};

function getCellText(value) {
  return value === null || value === undefined
    ? ""
    : String(value).trim();
}

function parseNumber(value) {
  const text = getCellText(value);

  if (!text) {
    return null;
  }

  const number = Number(text.replace(/,/g, ""));

  return Number.isFinite(number) ? number : null;
}

function parseMaxClass(value) {
  const text = getCellText(value);

  if (!text) {
    return null;
  }

  const match = text.match(/Max\s*Class\s*:?\s*(\d+)/i);

  if (match) {
    return Number(match[1]);
  }

  return parseNumber(value);
}

function parseAttendanceDate(value) {
  const match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (!match) {
    throw new Error("Invalid attendance date in the spreadsheet.");
  }

  const [, day, month, year] = match;

  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function parseSheet(sheet, sheetName) {
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    raw: false,
  });

  const academicYearText = getCellText(rows[2]?.join(" "));
  const sectionText = getCellText(rows[3]?.join(" "));

  // Ignore worksheets that are not attendance registers.
  const isAttendanceSheet =
    /Academic\s*Year/i.test(academicYearText) ||
    /Section\s*:/i.test(sectionText) ||
    /Attendance\s*as\s*on/i.test(sectionText);

  if (!isAttendanceSheet) {
    return null;
  }

  const academicYearMatch = academicYearText.match(
    /Academic\s*Year\s*:?\s*(\d{4}-\d{2})/i
  );

  const semesterMatch = academicYearText.match(
    /\b(VIII|VII|VI|IV|V|III|II|I)\s*Sem\b/i
  );

  const sectionMatch = sectionText.match(
    /Section\s*:?\s*([A-Za-z0-9-]+)/i
  );

  const dateMatch = sectionText.match(
    /Attendance\s*as\s*on\s*:?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{4})/i
  );

  if (!academicYearMatch || !semesterMatch || !sectionMatch || !dateMatch) {
    throw new Error(
      `Required academic year, semester, section or attendance date is missing in sheet "${sheetName}".`
    );
  }

  const academicYear = academicYearMatch[1];
  const semesterNumber = ROMAN_SEMESTERS[semesterMatch[1].toUpperCase()];
  const section = sectionMatch[1].trim().toUpperCase();
  const attendanceAsOnDate = parseAttendanceDate(dateMatch[1]);

  // Standard attendance register:
  // Row 6: Subject names and codes
  // Row 8: Max Class values
  // Row 10 onwards: Student records

  const headerRow = rows[5] || [];
  const maxClassRow = rows[7] || [];

  // Detect subject columns dynamically using the subject code
  // written in brackets in each heading.
  const subjects = [];

  for (let column = 3; column < headerRow.length; column++) {
    const heading = getCellText(headerRow[column]);

    const subjectMatch = heading.match(
      /^(.+?)\s*\(([A-Za-z0-9-]+)\)\s*$/
    );

    if (!subjectMatch) {
      continue;
    }

    subjects.push({
      subjectCode: subjectMatch[2].trim().toUpperCase(),
      subjectName: subjectMatch[1].trim(),
      classesConducted: parseMaxClass(maxClassRow[column]),
      column,
    });
  }

  if (subjects.length === 0) {
    throw new Error(
      `No subject codes found in the attendance headings of sheet "${sheetName}".`
    );
  }

  // Read student attendance records.
  const records = [];

  for (let rowIndex = 9; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] || [];

    const serialNumber = parseNumber(row[0]);
    const usn = getCellText(row[1]);

    // Student rows must contain both serial number and USN.
    if (serialNumber === null || !usn) {
      continue;
    }

    const studentSubjects = subjects.map((subject) => ({
      subjectCode: subject.subjectCode,
      subjectName: subject.subjectName,
      classesConducted: subject.classesConducted,
      classesAttended: parseNumber(row[subject.column]),
    }));

    records.push({
      usn,
      fullName: getCellText(row[2]) || null,
      section,
      subjects: studentSubjects,
    });
  }

  if (records.length === 0) {
    throw new Error(
      `No student records found in sheet "${sheetName}".`
    );
  }

  return {
    sheetName,
    academicYear,
    semesterNumber,
    section,
    attendanceAsOnDate,
    subjects: subjects.map(({ column, ...subject }) => subject),
    records,
  };
}

function readAttendanceSpreadsheet(fileBuffer) {
  const workbook = XLSX.read(fileBuffer, {
    type: "buffer",
  });

  const sheets = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];

    const parsedSheet = parseSheet(sheet, sheetName);

    // Non-attendance worksheets, such as Summary & Analytics,
    // are ignored.
    if (parsedSheet) {
      sheets.push(parsedSheet);
    }
  }

  if (sheets.length === 0) {
    throw new Error("No valid attendance register worksheets found.");
  }

  const firstSheet = sheets[0];

  // All section sheets in one workbook must belong to the same
  // academic year, semester and attendance date.
  for (const sheet of sheets) {
    if (
      sheet.academicYear !== firstSheet.academicYear ||
      sheet.semesterNumber !== firstSheet.semesterNumber ||
      sheet.attendanceAsOnDate !== firstSheet.attendanceAsOnDate
    ) {
      throw new Error(
        "All section sheets must have the same academic year, semester and attendance date."
      );
    }
  }

  return {
    academicYear: firstSheet.academicYear,
    semesterNumber: firstSheet.semesterNumber,
    attendanceAsOnDate: firstSheet.attendanceAsOnDate,
    sheets,
    records: sheets.flatMap((sheet) => sheet.records),
  };
}

module.exports = {
  readAttendanceSpreadsheet,
};
