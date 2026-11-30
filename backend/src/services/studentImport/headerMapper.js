
// Required columns in the official student template.
const REQUIRED_HEADERS = {
  usn: "usn",
  "student name": "fullName",
  "date of birth": "dateOfBirth",
  "student mobile number": "studentMobile",
  "student email": "email",
  "parent mobile number": "parentMobile",
  "parent email": "parentEmail",
  section: "section",
};

// Optional columns in the official student template.
const OPTIONAL_HEADERS = {
  gender: "gender",
};

// Normalize a spreadsheet column header.
function normalizeHeader(header) {
  return String(header)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// Map spreadsheet headers to internal JavaScript properties.
// requireSection defaults to true for the combined-upload workflow.
function mapHeaders(headers, { requireSection = true } = {}) {
  const columnIndexes = {};
  const seenHeaders = new Set();
  const missingHeaders = [];

  headers.forEach((header, index) => {
    const normalizedHeader = normalizeHeader(header);

    if (seenHeaders.has(normalizedHeader)) {
      const error = new Error(`Duplicate column header: "${header}"`);
      error.statusCode = 400;
      throw error;
    }

    seenHeaders.add(normalizedHeader);

    let internalProperty = REQUIRED_HEADERS[normalizedHeader];

    if (!internalProperty) {
      internalProperty = OPTIONAL_HEADERS[normalizedHeader];
    }

    if (internalProperty) {
      columnIndexes[internalProperty] = index;
    }
  });

  for (const [header, internalProperty] of Object.entries(
    REQUIRED_HEADERS
  )) {
    if (
      internalProperty === "section" &&
      !requireSection
    ) {
      continue;
    }

    if (!(internalProperty in columnIndexes)) {
      missingHeaders.push(header);
    }
  }

  if (missingHeaders.length > 0) {
    const error = new Error(
      `Missing required columns: ${missingHeaders.join(", ")}`
    );
    error.statusCode = 400;
    throw error;
  }

  return columnIndexes;
}

module.exports = {
  normalizeHeader,
  mapHeaders,
};
