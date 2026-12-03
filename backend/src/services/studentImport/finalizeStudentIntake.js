const pool = require("../../config/database");

const {
  initializeStudentProgression,
} = require("../semesterProgression/semesterProgressionService");

const {
  validateStudentRecord,
} = require("./validateStudent");

const {
  validateDuplicateStudents,
} = require("./duplicateValidator");

const {
  processStudentRecord,
} = require("./processStudentRecord");

const {
  createProctorGroups,
} = require("../proctorAllocation/createProctorGroups");

// Finalize student registration for a selected academic year.
async function finalizeStudentIntake({
  academicYear,
  adminUserId,
  students,
  allocations,
}) {
  // Step 1: Validate the request before opening a transaction.
  if (
    typeof academicYear !== "string" ||
    !/^\d{4}-\d{2}$/.test(academicYear)
  ) {
    const error = new Error("Invalid academic year format.");
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(adminUserId) || adminUserId <= 0) {
    const error = new Error("Invalid Admin identity.");
    error.statusCode = 401;
    throw error;
  }

  if (!Array.isArray(students) || students.length === 0) {
    const error = new Error("At least one student record is required.");
    error.statusCode = 400;
    throw error;
  }

  // Step 1A: Validate every submitted student record.
  const validatedRecords = students.map((student, index) => {
    const result = validateStudentRecord(student);

    return {
      rowNumber: index + 1,
      student: result.student,
      errors: result.errors,
      warnings: result.warnings,
    };
  });

  // Step 1B: Detect duplicates within the submitted batch.
  const duplicateErrors = validateDuplicateStudents(validatedRecords);

  const validationErrors = [];
  const validationWarnings = [];

  validatedRecords.forEach((record) => {
    const errors = [
      ...record.errors,
      ...(duplicateErrors.get(record.rowNumber) || []),
    ];

    if (errors.length > 0) {
      validationErrors.push({
        rowNumber: record.rowNumber,
        errors,
      });
    }

    if (record.warnings.length > 0) {
      validationWarnings.push({
        rowNumber: record.rowNumber,
        warnings: record.warnings,
      });
    }
  });

  // Reject the entire request if any student has a blocking error.
  if (validationErrors.length > 0) {
    const error = new Error(
      "Student validation failed. Please correct the highlighted records."
    );

    error.statusCode = 400;
    error.details = validationErrors;

    throw error;
  }

  // Use normalized student records for database processing.
  const validatedStudents = validatedRecords.map(
    (record) => record.student
  );

  // Step 2: Acquire a dedicated database connection.
  const connection = await pool.getConnection();

  try {
    // Step 3: Begin the transaction.
    await connection.beginTransaction();

    // Step 4: Find the authenticated Admin's profile.
    const [adminRows] = await connection.execute(
      `
        SELECT admin_id
        FROM admins
        WHERE user_id = ?
        LIMIT 1
      `,
      [adminUserId]
    );

    if (adminRows.length === 0) {
      const error = new Error("Admin profile not found.");
      error.statusCode = 403;
      throw error;
    }

    const adminId = adminRows[0].admin_id;

    // Step 5: Create the intake if it doesn't already exist.
    await connection.execute(
      `
        INSERT INTO intakes (
          academic_year,
          created_by_admin_id
        )
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE
          intake_id = LAST_INSERT_ID(intake_id)
      `,
      [academicYear, adminId]
    );

    // Step 6: Retrieve and lock the intake.
    const [intakeRows] = await connection.execute(
      `
        SELECT intake_id, status
        FROM intakes
        WHERE academic_year = ?
        FOR UPDATE
      `,
      [academicYear]
    );

    if (intakeRows.length === 0) {
      throw new Error("Unable to retrieve the registration intake.");
    }

    const intake = intakeRows[0];

    // Step 7: Prevent accidental re-finalization.
    if (intake.status === "finalized") {
      const error = new Error(
        "This registration year has already been finalized."
      );
      error.statusCode = 409;
      throw error;
    }

    // Step 8: Process each student and associate them with this intake.
    const processedStudentIds = [];

    for (const student of validatedStudents) {
      // Create a new account or reuse the existing student account.
      const studentId = await processStudentRecord(
        connection,
        student
      );

      // Associate the student with this registration year and section.
      await connection.execute(
        `
          INSERT INTO intake_students (
            intake_id,
            student_id,
            section
          )
          VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE
            section = ?
        `,
        [
          intake.intake_id,
          studentId,
          student.section,
          student.section,
        ]
      );

      // Retrieve the intake-specific student ID.
      const [intakeStudentRows] = await connection.execute(
        `
          SELECT intake_student_id
          FROM intake_students
          WHERE intake_id = ?
            AND student_id = ?
        `,
        [intake.intake_id, studentId]
      );

      const intakeStudentId =
        intakeStudentRows[0].intake_student_id;

      // Initialize the student's progression at Semester 3.
      await initializeStudentProgression(
        intakeStudentId,
        connection
      );

      // Create the initial regular Semester 3 attempt.
      await connection.execute(
        `
          INSERT IGNORE INTO student_semester_records (
            intake_student_id,
            semester_number,
            attempt_type,
            attempt_number
          )
          VALUES (?, 3, 'regular', 1)
        `,
        [intakeStudentId]
      );

      processedStudentIds.push(studentId);
    } 

    // Step 8A: Create Proctor groups when selections are supplied.
    // This uses the same transaction as student registration.
    let allocationResult = null;

    if (allocations !== undefined) {
      allocationResult = await createProctorGroups({
        connection,
        intakeId: intake.intake_id,
        adminId,
        allocations,
      });
    }

    // Step 9: Mark the intake as finalized only after all students succeed.
    await connection.execute(
      `
        UPDATE intakes
        SET
          status = 'finalized',
          finalized_at = CURRENT_TIMESTAMP
        WHERE intake_id = ?
      `,
      [intake.intake_id]
    );

    // Step 10: Commit all changes together.
    await connection.commit();

    return {
      intakeId: intake.intake_id,
      academicYear,
      status: "finalized",
      totalStudents: processedStudentIds.length,
      allocation: allocationResult,
      warnings: validationWarnings,
    };
  } catch (error) {
    // Roll back all changes if anything fails.
    await connection.rollback();
    throw error;
  } finally {
    // Always release the database connection.
    connection.release();
  }
}

module.exports = {
  finalizeStudentIntake,
};