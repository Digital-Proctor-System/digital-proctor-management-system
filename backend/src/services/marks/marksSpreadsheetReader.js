const XLSX = require("xlsx");

const SUBJECT_CODE_PATTERN = /^([A-Z]{2,}[0-9]{2,}[A-Z]*)\s*:/i;
const USN_PATTERN = /^[A-Z0-9]{8,}$/i;

function normalizeCell(value) {
  return String(value ?? "").trim();
}


function findMetadata(rows) {
  let semesterNumber = null;
  let section = null;

  for (const row of rows.slice(0, 8)) {
    for (let i = 0; i < row.length; i += 1) {
      const value = normalizeCell(row[i]);

      const semesterMatch =
        value.match(/\bSemester\s*[-:]?\s*(\d+)\b/i) ||
        value.match(/^(\d+)\s*-\s*Semester$/i);

      if (semesterMatch) {
        semesterNumber = Number(semesterMatch[1]);
      }

      const sectionMatch = value.match(
        /\bSection\s*[-:]?\s*([A-Z0-9]+)\b/i
      );

      if (sectionMatch) {
        section = sectionMatch[1].toUpperCase();
      } else if (/^Section\s*:?$/i.test(value)) {
        section = normalizeCell(row[i + 1]).toUpperCase() || null;
      }
    }
  }

  return { semesterNumber, section };
}


function parseMarksSpreadsheet(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("A valid Excel file is required.");
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
  });

  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    throw new Error("The uploaded workbook contains no worksheet.");
  }

  const worksheet = workbook.Sheets[sheetName];

  const rows = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (rows.length < 11) {
    throw new Error("The spreadsheet does not contain the expected marks data.");
  }

  const { semesterNumber, section } = findMetadata(rows);

  // Row 8 contains subject codes and course titles.
  const subjectHeaderRow = rows[7] || [];

  const subjects = subjectHeaderRow
    .map((cell, columnIndex) => {
        const value = normalizeCell(cell);
        const match = value.match(SUBJECT_CODE_PATTERN);

        if (!match) {
        return null;
        }

        return {
        subjectCode: match[1].toUpperCase(),
        subjectName: value.slice(match[0].length).trim() || null,
        columnIndex,
        };
    })
    .filter(Boolean);

  if (subjects.length === 0) {
    throw new Error("No valid subject codes were found in the spreadsheet.");
  }

  // Row 8 contains the USN heading.
  const usnColumn = subjectHeaderRow.findIndex(
    (cell) => normalizeCell(cell).toUpperCase() === "USN"
  );

  // Row 10 contains the Student Name heading.
  const studentNameRow = rows[9] || [];

  const nameColumn = studentNameRow.findIndex(
    (cell) => normalizeCell(cell).toLowerCase() === "student name"
  );

  if (usnColumn === -1 || nameColumn === -1) {
    throw new Error("Could not identify the student USN and name columns.");
  }

  // Student records begin at row 11.
  const students = [];

  for (const row of rows.slice(10)) {
    const usn = normalizeCell(row[usnColumn]).toUpperCase();

    // Ignore averages, signatures, and other non-student rows.
    if (!USN_PATTERN.test(usn)) {
      continue;
    }

    const studentName = normalizeCell(row[nameColumn]);

    const studentSubjects = subjects.map((subject) => {
      const rawValue = normalizeCell(row[subject.columnIndex]);

      if (rawValue === "" || rawValue.toUpperCase() === "AB") {
        return {
          subjectCode: subject.subjectCode,
          subjectName: subject.subjectName,
          marks: null,
          status: "absent",
        };
      }

      const marks = Number(rawValue);

      if (!Number.isFinite(marks)) {
        throw new Error(
          `Invalid marks value for USN ${usn}, subject ${subject.subjectCode}.`
        );
      }

      return {
        subjectCode: subject.subjectCode,
        subjectName: subject.subjectName,
        marks,
        status: "marked",
      };
    });

    students.push({
      usn,
      studentName,
      subjects: studentSubjects,
    });
  }

  if (students.length === 0) {
    throw new Error("No student records were found in the spreadsheet.");
  }

  return {
    semesterNumber,
    section,
    subjects: subjects.map((subject) => ({
      subjectCode: subject.subjectCode,
      subjectName: subject.subjectName,
    })),
    students,
  };
}

module.exports = {
  parseMarksSpreadsheet,
};
