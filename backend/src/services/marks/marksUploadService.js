const pool = require("../../config/database");

const ASSESSMENT_COLUMNS = {
  IA1: {
    marksColumn: "ia1_marks",
    statusColumn: "ia1_status",
  },
  IA2: {
    marksColumn: "ia2_marks",
    statusColumn: "ia2_status",
  },
  IA3: {
    marksColumn: "ia3_marks",
    statusColumn: "ia3_status",
  },
  SEE: {
    marksColumn: "see_marks",
    statusColumn: "see_status",
  },
};

// Save marks for one assessment without changing other assessment marks.
async function uploadMarksRecords({
  assessmentType,
  validStudents,
}) {
  const columns = ASSESSMENT_COLUMNS[assessmentType];

  if (!columns) {
    throw new Error("Invalid assessment type.");
  }

  if (!Array.isArray(validStudents) || validStudents.length === 0) {
    throw new Error("There are no valid student records to upload.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let studentCount = 0;
    let subjectCount = 0;

    for (const student of validStudents) {
      for (const subject of student.subjects) {
        if (
          !subject.subjectCode ||
          !subject.subjectName ||
          !["marked", "absent"].includes(subject.status)
        ) {
          throw new Error(
            `Invalid marks data for student ${student.usn}.`
          );
        }

        const marks =
          subject.status === "absent" ? null : subject.marks;

        if (
          subject.status === "marked" &&
          (typeof marks !== "number" || !Number.isFinite(marks))
        ) {
          throw new Error(
            `Invalid marks value for ${student.usn}, subject ${subject.subjectCode}.`
          );
        }

        // Create the semester subject if it does not exist.
        // If it already exists, update only its subject name.
        await connection.execute(
          `INSERT INTO student_semester_subjects
            (semester_record_id, subject_code, subject_name)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE
            subject_name = VALUES(subject_name)`,
          [
            student.semesterRecordId,
            subject.subjectCode,
            subject.subjectName,
          ]
        );

        // Retrieve the semester subject ID.
        const [semesterSubjects] = await connection.execute(
          `SELECT semester_subject_id
           FROM student_semester_subjects
           WHERE semester_record_id = ?
             AND subject_code = ?
           LIMIT 1`,
          [
            student.semesterRecordId,
            subject.subjectCode,
          ]
        );

        if (semesterSubjects.length === 0) {
          throw new Error(
            `Could not find semester subject ${subject.subjectCode}.`
          );
        }

        const semesterSubjectId =
          semesterSubjects[0].semester_subject_id;

        // Create or update only the selected assessment.
        await connection.execute(
          `INSERT INTO student_subject_assessments
            (semester_subject_id, ${columns.marksColumn}, ${columns.statusColumn})
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE
            ${columns.marksColumn} = VALUES(${columns.marksColumn}),
            ${columns.statusColumn} = VALUES(${columns.statusColumn})`,
          [
            semesterSubjectId,
            marks,
            subject.status,
          ]
        );

        subjectCount++;
      }

      studentCount++;
    }

    await connection.commit();

    return {
      studentCount,
      subjectCount,
      assessmentType,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  uploadMarksRecords,
};
