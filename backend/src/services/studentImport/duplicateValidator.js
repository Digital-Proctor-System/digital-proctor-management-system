
function getRecordId(record) {
  return record.recordId ?? record.rowNumber;
}

// Find duplicate values in a collection of student records.
function findDuplicates(records, field, normalizeValue) {
  const occurrences = new Map();

  records.forEach((record) => {
    const value = record.student[field];

    if (
      value === null ||
      value === undefined ||
      String(value).trim() === ""
    ) {
      return;
    }

    const normalizedValue = normalizeValue(value);
    const recordId = getRecordId(record);

    if (!occurrences.has(normalizedValue)) {
      occurrences.set(normalizedValue, []);
    }

    occurrences.get(normalizedValue).push(recordId);
  });

  const duplicates = new Map();

  for (const [value, recordIds] of occurrences.entries()) {
    if (recordIds.length > 1) {
      duplicates.set(value, recordIds);
    }
  }

  return duplicates;
}

// Detect duplicate USNs and student emails.
function validateDuplicateStudents(records) {
  const errorsByRecord = new Map();

  const duplicateUSNs = findDuplicates(
    records,
    "usn",
    (value) => String(value).trim().toUpperCase()
  );

  const duplicateEmails = findDuplicates(
    records,
    "email",
    (value) => String(value).trim().toLowerCase()
  );

  for (const [, recordIds] of duplicateUSNs.entries()) {
    for (const recordId of recordIds) {
      if (!errorsByRecord.has(recordId)) {
        errorsByRecord.set(recordId, []);
      }

      errorsByRecord.get(recordId).push(
        "USN is duplicated within the uploaded spreadsheet."
      );
    }
  }

  for (const [, recordIds] of duplicateEmails.entries()) {
    for (const recordId of recordIds) {
      if (!errorsByRecord.has(recordId)) {
        errorsByRecord.set(recordId, []);
      }

      errorsByRecord.get(recordId).push(
        "Student email is duplicated within the uploaded spreadsheet."
      );
    }
  }

  return errorsByRecord;
}

module.exports = {
  validateDuplicateStudents,
};
