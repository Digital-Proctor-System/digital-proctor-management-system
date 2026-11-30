const pool = require("../../config/database");

// Save or update the latest cumulative attendance for a subject.
async function saveSubjectAttendance(data, connection = pool) {
  const {
    semesterSubjectId,
    classesConducted = null,
    classesAttended = null,
    attendancePercentage = null,
    updatedOn = null,
  } = data;

  await connection.execute(
    `INSERT INTO student_subject_attendance (
        semester_subject_id,
        classes_conducted,
        classes_attended,
        attendance_percentage,
        updated_on
     )
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
        classes_conducted = VALUES(classes_conducted),
        classes_attended = VALUES(classes_attended),
        attendance_percentage = VALUES(attendance_percentage),
        updated_on = VALUES(updated_on)`,
    [
      semesterSubjectId,
      classesConducted,
      classesAttended,
      attendancePercentage,
      updatedOn,
    ]
  );
}

module.exports = {
  saveSubjectAttendance,
};
