const pool = require("../../config/database");

async function validateMarksUpload({
  academicYear,
  section,
  assessmentType,
  parsedData,
}) {
  const errors = [];
  const warnings = [];
  const validatedStudents = [];

  const validAssessmentTypes = ["IA1", "IA2", "IA3", "SEE"];

  if (!validAssessmentTypes.includes(assessmentType)) {
    throw new Error("Invalid assessment type.");
  }

  if (!academicYear || !/^\d{4}-\d{2}$/.test(academicYear)) {
    throw new Error("A valid academic year is required.");
  }

  if (!section || !section.trim()) {
    throw new Error("Section is required.");
  }

  if (!parsedData || !Array.isArray(parsedData.students)) {
    throw new Error("Invalid parsed marks data.");
  }

  if (parsedData.section !== section.toUpperCase()) {
    throw new Error(
      `Selected section ${section} does not match spreadsheet section ${parsedData.section}.`
    );
  }

  if (!parsedData.semesterNumber) {
    throw new Error("Semester information is missing from the spreadsheet.");
  }

  const [intakes] = await pool.query(
    `SELECT intake_id, status
     FROM intakes
     WHERE academic_year = ?`,
    [academicYear]
  );

  if (intakes.length === 0) {
    throw new Error("The selected registration year was not found.");
  }

  const intake = intakes[0];

  if (intake.status !== "finalized") {
    throw new Error("The selected registration year is not finalized.");
  }

  const [sections] = await pool.query(
    `SELECT COUNT(*) AS section_count
     FROM intake_students
     WHERE intake_id = ?
       AND section = ?`,
    [intake.intake_id, section]
  );

  if (sections[0].section_count === 0) {
    throw new Error(
      "The selected section does not exist in this registration year."
    );
  }

  const seenUSNs = new Set();

  for (const student of parsedData.students) {
    const usn = student.usn.toUpperCase();

    if (seenUSNs.has(usn)) {
      errors.push({
        usn,
        message: "Duplicate student USN in the spreadsheet.",
      });
      continue;
    }

    seenUSNs.add(usn);

    const [studentRows] = await pool.query(
      `SELECT
          ist.intake_student_id,
          s.student_id,
          s.usn,
          s.full_name
       FROM intake_students ist
       JOIN students s
         ON s.student_id = ist.student_id
       WHERE ist.intake_id = ?
         AND ist.section = ?
         AND s.usn = ?`,
      [intake.intake_id, section, usn]
    );

    if (studentRows.length === 0) {
      errors.push({
        usn,
        message: "Student not found in the selected registration year and section.",
      });
      continue;
    }

    const intakeStudent = studentRows[0];

    const [semesterRecords] = await pool.query(
      `SELECT semester_record_id, attempt_type, attempt_number
       FROM student_semester_records
       WHERE intake_student_id = ?
         AND semester_number = ?
         AND completion_date IS NULL
       ORDER BY attempt_number DESC
       LIMIT 1`,
      [intakeStudent.intake_student_id, parsedData.semesterNumber]
    );

    if (semesterRecords.length === 0) {
      errors.push({
        usn,
        message: `No active Semester ${parsedData.semesterNumber} record found.`,
      });
      continue;
    }

    validatedStudents.push({
      intakeStudentId: intakeStudent.intake_student_id,
      studentId: intakeStudent.student_id,
      usn: intakeStudent.usn,
      studentName: intakeStudent.full_name,
      semesterRecordId: semesterRecords[0].semester_record_id,
      attemptType: semesterRecords[0].attempt_type,
      attemptNumber: semesterRecords[0].attempt_number,
      subjects: student.subjects,
    });
  }

  if (validatedStudents.length === 0) {
    errors.push({
      message: "No valid student records are available for this upload.",
    });
  }

  if (errors.length > 0) {
    warnings.push(
      "Correct the listed errors before finalizing the marks upload."
    );
  }

  return {
    academicYear,
    intakeId: intake.intake_id,
    section,
    semesterNumber: parsedData.semesterNumber,
    assessmentType,
    subjects: parsedData.subjects,
    totalStudents: parsedData.students.length,
    validStudents: validatedStudents.length,
    invalidStudents: parsedData.students.length - validatedStudents.length,
    errors,
    warnings,
    students: validatedStudents,
  };
}

module.exports = {
  validateMarksUpload,
};
