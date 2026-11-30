
const pool = require("../../config/database");

// Normalize USNs for case-insensitive comparison.
function normalizeUSN(value) {
  return String(value).trim().toUpperCase();
}

// Normalize emails for case-insensitive comparison.
function normalizeEmail(value) {
  return String(value).trim().toLowerCase();
}

// Get a unique identifier for each uploaded record.
function getRecordId(record) {
  return record.recordId ?? record.rowNumber;
}

// Build a lookup from a normalized value to record identifiers.
function buildRowLookup(records, field, normalizeValue) {
  const lookup = new Map();

  for (const record of records) {
    const value = record.student[field];

    if (
      value === null ||
      value === undefined ||
      String(value).trim() === ""
    ) {
      continue;
    }

    const normalizedValue = normalizeValue(value);
    const recordId = getRecordId(record);

    if (!lookup.has(normalizedValue)) {
      lookup.set(normalizedValue, []);
    }

    lookup.get(normalizedValue).push(recordId);
  }

  return lookup;
}

// Check uploaded student records against existing database accounts.
async function validateDatabaseDuplicates(records, db = pool) {
  const errorsByRecord = new Map();

  const usnLookup = buildRowLookup(
    records,
    "usn",
    normalizeUSN
  );

  const emailLookup = buildRowLookup(
    records,
    "email",
    normalizeEmail
  );

  const usns = [...usnLookup.keys()];
  const emails = [...emailLookup.keys()];

  if (usns.length === 0 && emails.length === 0) {
    return errorsByRecord;
  }

  const conditions = [];
  const parameters = [];

  if (usns.length > 0) {
    const placeholders = usns.map(() => "?").join(", ");

    conditions.push(
      `LOWER(TRIM(u.username)) IN (${placeholders})`
    );
    parameters.push(...usns.map((value) => value.toLowerCase()));

    conditions.push(
      `LOWER(TRIM(s.usn)) IN (${placeholders})`
    );
    parameters.push(...usns.map((value) => value.toLowerCase()));
  }

  if (emails.length > 0) {
    const placeholders = emails.map(() => "?").join(", ");

    conditions.push(
      `LOWER(TRIM(u.email)) IN (${placeholders})`
    );
    parameters.push(...emails);
  }

  const sql = `
    SELECT
      u.user_id,
      u.role,
      LOWER(TRIM(u.username)) AS username,
      LOWER(TRIM(u.email)) AS email,
      LOWER(TRIM(s.usn)) AS usn
    FROM users AS u
    LEFT JOIN students AS s
      ON s.user_id = u.user_id
    WHERE ${conditions.join(" OR ")}
  `;

  const [databaseRows] = await db.execute(sql, parameters);

  // Create a lookup from unique record ID to uploaded student.
  const recordsById = new Map(
    records.map((record) => [getRecordId(record), record])
  );

  for (const row of databaseRows) {
    const existingUsername = row.username
      ? normalizeUSN(row.username)
      : null;

    const existingUSN = row.usn
      ? normalizeUSN(row.usn)
      : null;

    const existingEmail = row.email
      ? normalizeEmail(row.email)
      : null;

    const isStudentAccount = row.role === "student";

    if (existingEmail) {
      const matchingRecordIds =
        emailLookup.get(existingEmail) || [];

      for (const recordId of matchingRecordIds) {
        const uploadedRecord = recordsById.get(recordId);

        const uploadedUSN = uploadedRecord?.student?.usn
          ? normalizeUSN(uploadedRecord.student.usn)
          : null;

        const belongsToSameStudent =
          isStudentAccount &&
          uploadedUSN !== null &&
          (uploadedUSN === existingUsername ||
            uploadedUSN === existingUSN);

        if (!belongsToSameStudent) {
          if (!errorsByRecord.has(recordId)) {
            errorsByRecord.set(recordId, []);
          }

          errorsByRecord.get(recordId).push(
            "Student email already belongs to another account."
          );
        }
      }
    }
  }

  return errorsByRecord;
}

module.exports = {
  validateDatabaseDuplicates,
};
