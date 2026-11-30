const pool = require("../../config/database");
const { sendEmail } = require("../email/emailService");

// Escape values before inserting database content into email HTML.
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Send parent notifications for students with low attendance
// in the newly uploaded attendance sheet.
async function sendAttendanceEmailNotifications(uploadId) {
  const [rows] = await pool.execute(
    `SELECT
       ist.intake_student_id,
       s.usn,
       s.full_name,
       s.parent_email,
       sa.semester_number,
       sa.subject_code,
       sa.subject_name,
       sa.classes_conducted,
       sa.classes_attended,
       ROUND(
         (sa.classes_attended / NULLIF(sa.classes_conducted, 0)) * 100,
         2
       ) AS attendance_percentage
     FROM student_attendance sa
     JOIN intake_students ist
       ON ist.intake_student_id = sa.intake_student_id
     JOIN students s
       ON s.student_id = ist.student_id
     WHERE sa.last_upload_id = ?
       AND sa.classes_conducted > 0
       AND (sa.classes_attended / sa.classes_conducted) < 0.75
     ORDER BY s.usn, sa.subject_code`,
    [uploadId]
  );

  // Group all low-attendance subjects by student.
  const studentNotifications = new Map();

  for (const row of rows) {
    if (!studentNotifications.has(row.intake_student_id)) {
      studentNotifications.set(row.intake_student_id, {
        intakeStudentId: row.intake_student_id,
        usn: row.usn,
        fullName: row.full_name,
        parentEmail: row.parent_email,
        semesterNumber: row.semester_number,
        subjects: [],
      });
    }

    studentNotifications
      .get(row.intake_student_id)
      .subjects.push({
        subjectCode: row.subject_code,
        subjectName: row.subject_name,
        classesConducted: row.classes_conducted,
        classesAttended: row.classes_attended,
        percentage: row.attendance_percentage,
      });
  }

  const result = {
    studentsIdentified: studentNotifications.size,
    emailsSent: 0,
    emailsFailed: 0,
    missingParentEmail: 0,
    alreadyProcessed: 0,
  };

  for (const student of studentNotifications.values()) {
    // Avoid sending the same notification twice for one upload.
    const [existing] = await pool.execute(
      `SELECT notification_id
       FROM attendance_email_notifications
       WHERE attendance_upload_id = ?
         AND intake_student_id = ?
       LIMIT 1`,
      [uploadId, student.intakeStudentId]
    );

    if (existing.length > 0) {
      result.alreadyProcessed++;
      continue;
    }

    if (!student.parentEmail) {
      await pool.execute(
        `INSERT INTO attendance_email_notifications
         (
           attendance_upload_id,
           intake_student_id,
           recipient_email,
           status
         )
         VALUES (?, ?, NULL, 'missing_parent_email')`,
        [uploadId, student.intakeStudentId]
      );

      result.missingParentEmail++;
      continue;
    }

    // Create the tracking record before attempting delivery.
    // This prevents a repeated processing attempt from sending duplicates.
    const [notification] = await pool.execute(
      `INSERT INTO attendance_email_notifications
       (
         attendance_upload_id,
         intake_student_id,
         recipient_email,
         status,
         error_message
       )
       VALUES (?, ?, ?, 'failed', 'Email delivery did not complete.')`,
      [uploadId, student.intakeStudentId, student.parentEmail]
    );

    const subjectRows = student.subjects.map((subject) => `
      <tr>
        <td>${escapeHtml(subject.subjectCode)}</td>
        <td>${escapeHtml(subject.subjectName || "-")}</td>
        <td>${subject.classesAttended} / ${subject.classesConducted}</td>
        <td>${subject.percentage}%</td>
      </tr>
    `).join("");

    const html = `
      <h2>Attendance Alert</h2>

      <p>Dear Parent/Guardian,</p>

      <p>
        This is to inform you that the attendance of
        <strong>${escapeHtml(student.fullName || student.usn)}</strong>
        (${escapeHtml(student.usn)}) is below 75% in the following
        subject(s) for Semester ${student.semesterNumber}.
      </p>

      <table border="1" cellpadding="8" cellspacing="0"
        style="border-collapse: collapse;">
        <thead>
          <tr>
            <th>Subject Code</th>
            <th>Subject Name</th>
            <th>Classes Attended / Conducted</th>
            <th>Attendance</th>
          </tr>
        </thead>
        <tbody>
          ${subjectRows}
        </tbody>
      </table>

      <p>
        We request you to kindly take note of your ward's attendance
        and encourage regular attendance.
      </p>

      <p>
        Regards,<br/>
        Digital Proctor Management System
      </p>
    `;

    try {
      await sendEmail({
        to: student.parentEmail,
        subject: `Attendance Alert - ${student.usn}`,
        html,
      });

      await pool.execute(
        `UPDATE attendance_email_notifications
         SET status = 'sent',
             error_message = NULL,
             sent_at = CURRENT_TIMESTAMP
         WHERE notification_id = ?`,
        [notification.insertId]
      );

      result.emailsSent++;
    } catch (error) {
      await pool.execute(
        `UPDATE attendance_email_notifications
         SET status = 'failed',
             error_message = ?
         WHERE notification_id = ?`,
        [error.message, notification.insertId]
      );

      result.emailsFailed++;
    }
  }

  return result;
}

module.exports = {
  sendAttendanceEmailNotifications,
};
