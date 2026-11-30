const pool = require("../../config/database");

// Retrieve attendance for one student in a selected semester.
async function getStudentAttendance(semesterRecordId) {
  const [rows] = await pool.query(
    `SELECT
       subject_code,
       subject_name,
       classes_conducted,
       classes_attended,
       ROUND(
         (classes_attended / NULLIF(classes_conducted, 0)) * 100,
         2
       ) AS attendance_percentage,
       attendance_as_on_date
     FROM student_attendance
     WHERE semester_record_id = ?
     ORDER BY subject_code`,
    [semesterRecordId]
  );

  return rows;
}

// Retrieve attendance for all students in a Proctor's group.
async function getGroupAttendance(groupId, semesterNumber) {
  const [rows] = await pool.query(
    `SELECT
       ist.intake_student_id,
       s.usn,
       s.full_name,
       ist.section,
       ssr.semester_record_id,
       ssr.attempt_type,
       ssr.attempt_number,
       sa.subject_code,
       sa.subject_name,
       sa.classes_conducted,
       sa.classes_attended,
       ROUND(
         (sa.classes_attended / NULLIF(sa.classes_conducted, 0)) * 100,
         2
       ) AS attendance_percentage,
       sa.attendance_as_on_date,
       sa.last_upload_id,
       aen.status AS parent_email_notification_status,
       aen.sent_at AS parent_email_sent_at
     FROM group_memberships gm
     JOIN students s
       ON s.student_id = gm.student_id
     JOIN proctor_groups pg
       ON pg.group_id = gm.group_id
     JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = pg.intake_id
     LEFT JOIN student_semester_records ssr
       ON ssr.semester_record_id = (
         SELECT active_ssr.semester_record_id
         FROM student_semester_records active_ssr
         WHERE active_ssr.intake_student_id = ist.intake_student_id
           AND active_ssr.semester_number = ?
           AND active_ssr.completion_date IS NULL
         ORDER BY active_ssr.attempt_number DESC
         LIMIT 1
       )
     LEFT JOIN student_attendance sa
       ON sa.semester_record_id = ssr.semester_record_id
     LEFT JOIN attendance_email_notifications aen
       ON aen.attendance_upload_id = sa.last_upload_id
       AND aen.intake_student_id = ist.intake_student_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn, sa.subject_code`,
    [semesterNumber, groupId]
  );

  return rows;
}


module.exports = {
  getStudentAttendance,
  getGroupAttendance,
};
