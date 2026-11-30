const pool = require("../../config/database");

// Create or update assessment marks for a subject.
async function saveSubjectAssessment(data, connection = pool) {
  const {
    semesterSubjectId,
    ia1Marks = null,
    ia2Marks = null,
    ia3Marks = null,
    finalIaMarks = null,
    seeMarks = null,
  } = data;

  await connection.execute(
    `INSERT INTO student_subject_assessments (
        semester_subject_id,
        ia1_marks,
        ia2_marks,
        ia3_marks,
        final_ia_marks,
        see_marks
     )
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
        ia1_marks = VALUES(ia1_marks),
        ia2_marks = VALUES(ia2_marks),
        ia3_marks = VALUES(ia3_marks),
        final_ia_marks = VALUES(final_ia_marks),
        see_marks = VALUES(see_marks)`,
    [
      semesterSubjectId,
      ia1Marks,
      ia2Marks,
      ia3Marks,
      finalIaMarks,
      seeMarks,
    ]
  );
}

module.exports = {
  saveSubjectAssessment,
};
