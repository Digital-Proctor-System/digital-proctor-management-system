// Fields that must be present before an intake can be finalized.
const BLOCKING_REQUIRED_FIELDS = [
  "usn",
  "dateOfBirth",
  "section",
];

// Missing values in these fields should warn the Admin,
// but must not prevent student registration.
const WARNING_FIELDS = [
  ["fullName", "Student name is missing."],
  ["studentMobile", "Student mobile number is missing."],
  ["email", "Student email is missing."],
  ["parentMobile", "Parent mobile number is missing."],
  ["parentEmail", "Parent email is missing."],
  ["gender", "Gender information is missing."],
];

// Check whether a field has an empty or missing value.
function isMissingValue(value) {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  );
}

// Check fields whose absence must block finalization.
function validateRequiredFields(student) {
  const errors = [];

  for (const field of BLOCKING_REQUIRED_FIELDS) {
    if (isMissingValue(student[field])) {
      errors.push(`${field} is required.`);
    }
  }

  return errors;
}

// Check fields whose absence should only warn the Admin.
function validateMissingFieldWarnings(student) {
  const warnings = [];

  for (const [field, message] of WARNING_FIELDS) {
    if (isMissingValue(student[field])) {
      warnings.push(message);
    }
  }

  return warnings;
}

// Check whether a value is a valid Indian mobile number.
function isValidIndianMobile(value) {
  const mobile = String(value).trim();

  const mobilePattern = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

  return mobilePattern.test(mobile);
}

function validateMobileNumbers(student) {
  const errors = [];

  const mobileFields = [
    ["studentMobile", "Student mobile number"],
    ["parentMobile", "Parent mobile number"],
  ];

  for (const [field, label] of mobileFields) {
    const value = student[field];

    if (
      value === null ||
      value === undefined ||
      String(value).trim() === ""
    ) {
      continue;
    }

    if (!isValidIndianMobile(value)) {
      errors.push(
        `${label} must be a valid 10-digit Indian mobile number, optionally prefixed with +91.`
      );
    }
  }

  return errors;
}

// Check whether a value has a basic valid email format.
function isValidEmail(value) {
  if (typeof value !== "string") {
    return false;
  }

  const email = value.trim();

  // Basic email format check.
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  return emailPattern.test(email);
}

// Validate student and parent email addresses.
function validateEmails(student) {
  const errors = [];

  const emailFields = [
    ["email", "Student email"],
    ["parentEmail", "Parent email"],
  ];

  for (const [field, label] of emailFields) {
    const value = student[field];

    if (
      value === null ||
      value === undefined ||
      String(value).trim() === ""
    ) {
      continue;
    }

    if (!isValidEmail(value)) {
      errors.push(`${label} must have a valid email format.`);
    }
  }

  return errors;
}

// Convert a DOB value into YYYY-MM-DD format.
// Return null if the value is not a supported valid date.
function parseDateOfBirth(value) {
  let day;
  let month;
  let year;

  // Case 1: ExcelJS has returned a JavaScript Date object.
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }

    day = value.getUTCDate();
    month = value.getUTCMonth() + 1;
    year = value.getUTCFullYear();
  }

  // Case 2: CSV or text-based Excel value.
  else if (typeof value === "string") {
    const normalizedValue = value.trim();

    // Format 1: DD-MM-YYYY or DD/MM/YYYY.
    const dmyMatch = normalizedValue.match(
      /^(\d{2})[-/](\d{2})[-/](\d{4})$/
    );

    // Format 2: YYYY-MM-DD.
    const isoMatch = normalizedValue.match(
      /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (dmyMatch) {
      day = Number(dmyMatch[1]);
      month = Number(dmyMatch[2]);
      year = Number(dmyMatch[3]);
    } else if (isoMatch) {
      year = Number(isoMatch[1]);
      month = Number(isoMatch[2]);
      day = Number(isoMatch[3]);
    } else {
      return null;
    }
  }

  // Unsupported types, including unformatted numeric Excel dates.
  else {
    return null;
  }

  // Check that the date components form a real calendar date.
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  // Return the normalized date.
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

// Validate the date of birth.
function validateDateOfBirth(student) {
  const value = student.dateOfBirth;

  // Required-field validation handles empty values separately.
  if (isMissingValue(value)) {
    return [];
  }

  if (!parseDateOfBirth(value)) {
    return [
      "Date of birth must be a valid date in DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD format.",
    ];
  }

  return [];
}

function validateStudentRecord(student) {
  const errors = [];
  const warnings = [];

  // Blocking validations.
  errors.push(...validateRequiredFields(student));
  errors.push(...validateMobileNumbers(student));
  errors.push(...validateEmails(student));
  errors.push(...validateDateOfBirth(student));

  // Non-blocking validations.
  warnings.push(...validateMissingFieldWarnings(student));

  const normalizedStudent = { ...student };

  const normalizedDate = parseDateOfBirth(student.dateOfBirth);

  if (normalizedDate !== null) {
    normalizedStudent.dateOfBirth = normalizedDate;
  }

  return {
    student: normalizedStudent,
    errors,
    warnings,
  };
}

module.exports = {
  validateRequiredFields,
  isValidIndianMobile,
  validateMobileNumbers,
  isValidEmail,
  validateEmails,
  parseDateOfBirth,
  validateDateOfBirth,
  validateStudentRecord,
};
