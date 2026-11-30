const bcrypt = require("bcryptjs");

// Normalize USN to uppercase for consistent account lookup.
function normalizeUSN(value) {
  return String(value).trim().toUpperCase();
}

// Convert optional empty values into null for new database records.
function normalizeOptionalValue(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();

  return normalized === "" ? null : normalized;
}

// Generate the initial password in DDMMYYYY format from a YYYY-MM-DD DOB.
function generateInitialPassword(dateOfBirth) {
  const [year, month, day] = String(dateOfBirth).split("-");

  return `${day}${month}${year}`;
}

// Throw a consistent HTTP conflict error.
function throwConflict(message) {
  const error = new Error(message);
  error.statusCode = 409;
  throw error;
}

// Find an existing student or create a new student account.
// The caller supplies a connection belonging to an active transaction.
async function processStudentRecord(connection, student) {
  const usn = normalizeUSN(student.usn);

  // Step 1: Look for an existing student using their permanent USN.
  const [studentRows] = await connection.execute(
    `
      SELECT
        s.student_id,
        s.usn,
        u.user_id,
        u.username,
        u.email,
        u.role
      FROM students AS s
      INNER JOIN users AS u
        ON u.user_id = s.user_id
      WHERE UPPER(TRIM(s.usn)) = ?
      LIMIT 1
      FOR UPDATE
    `,
    [usn]
  );

  const existingStudent = studentRows[0] || null;

  // Step 2: Check whether the USN conflicts with another account.
  if (!existingStudent) {
    const [usernameRows] = await connection.execute(
      `
        SELECT user_id, username, role
        FROM users
        WHERE UPPER(TRIM(username)) = ?
        LIMIT 1
        FOR UPDATE
      `,
      [usn]
    );

    if (usernameRows.length > 0) {
      throwConflict(
        "This USN already exists as a non-student account username."
      );
    }
  }

  // Step 3: Normalize the supplied optional fields.
  const email = normalizeOptionalValue(student.email);
  const fullName = normalizeOptionalValue(student.fullName);
  const gender = normalizeOptionalValue(student.gender);
  const studentMobile = normalizeOptionalValue(student.studentMobile);
  const parentMobile = normalizeOptionalValue(student.parentMobile);
  const parentEmail = normalizeOptionalValue(student.parentEmail);

  // Step 4: Check whether the supplied email belongs to another account.
  if (email !== null) {
    const parameters = [email];

    let emailSql = `
      SELECT user_id
      FROM users
      WHERE LOWER(TRIM(email)) = LOWER(?)
    `;

    if (existingStudent) {
      emailSql += " AND user_id <> ?";
      parameters.push(existingStudent.user_id);
    }

    emailSql += " LIMIT 1 FOR UPDATE";

    const [emailRows] = await connection.execute(
      emailSql,
      parameters
    );

    if (emailRows.length > 0) {
      throwConflict(
        "The supplied student email already belongs to another account."
      );
    }
  }

  // Step 5: Reuse an existing student's permanent account.
  if (existingStudent) {
    const userUpdates = [];
    const userParameters = [];

    const studentUpdates = [];
    const studentParameters = [];

    // Update email only when a non-empty value is supplied.
    if (email !== null) {
      userUpdates.push("email = ?");
      userParameters.push(email);
    }

    // Update only supplied profile values.
    // Blank spreadsheet fields preserve existing database values.
    const profileFields = [
      ["full_name", fullName],
      ["gender", gender],
      ["student_mobile", studentMobile],
      ["parent_mobile", parentMobile],
      ["parent_email", parentEmail],
    ];

    for (const [column, value] of profileFields) {
      if (value !== null) {
        studentUpdates.push(`${column} = ?`);
        studentParameters.push(value);
      }
    }

    // DOB is mandatory, so it is always supplied after validation.
    studentUpdates.push("date_of_birth = ?");
    studentParameters.push(student.dateOfBirth);

    // Update the user email if necessary.
    if (userUpdates.length > 0) {
      await connection.execute(
        `
          UPDATE users
          SET ${userUpdates.join(", ")}
          WHERE user_id = ?
        `,
        [...userParameters, existingStudent.user_id]
      );
    }

    // Update the existing student profile.
    await connection.execute(
      `
        UPDATE students
        SET ${studentUpdates.join(", ")}
        WHERE student_id = ?
      `,
      [...studentParameters, existingStudent.student_id]
    );

    // Return the existing permanent student ID.
    return existingStudent.student_id;
  }

  // Step 6: Create a new student account.
  const initialPassword = generateInitialPassword(
    student.dateOfBirth
  );

  // Never store the plaintext initial password.
  const passwordHash = await bcrypt.hash(initialPassword, 12);

  const [userResult] = await connection.execute(
    `
      INSERT INTO users (
        username,
        email,
        password_hash,
        role,
        account_status,
        must_change_password
      )
      VALUES (?, ?, ?, 'student', 'active', 1)
    `,
    [usn, email, passwordHash]
  );

  const userId = userResult.insertId;

  // Step 7: Create the permanent student profile.
  const [studentResult] = await connection.execute(
    `
      INSERT INTO students (
        user_id,
        usn,
        full_name,
        date_of_birth,
        gender,
        student_mobile,
        parent_mobile,
        parent_email
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      userId,
      usn,
      fullName,
      student.dateOfBirth,
      gender,
      studentMobile,
      parentMobile,
      parentEmail,
    ]
  );

  return studentResult.insertId;
}

module.exports = {
  processStudentRecord,
};
