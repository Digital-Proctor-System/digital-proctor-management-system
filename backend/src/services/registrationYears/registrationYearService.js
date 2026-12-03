
const pool = require("../../config/database");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateIntakeId(intakeId) {
  const value = String(intakeId ?? "").trim();

  if (!/^[1-9]\d*$/.test(value)) {
    throw createError("Invalid registration year ID.");
  }

  return value;
}

async function getCount(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return Number(rows[0]?.total || 0);
}

// List registered academic years and their basic summary.
async function getRegistrationYears() {
  const [rows] = await pool.execute(
    `SELECT
        i.intake_id,
        i.academic_year,
        i.status,
        i.created_at,
        i.finalized_at,

        (
          SELECT COUNT(*)
          FROM intake_students ist
          WHERE ist.intake_id = i.intake_id
        ) AS student_count,

        (
          SELECT COUNT(DISTINCT ist.section)
          FROM intake_students ist
          WHERE ist.intake_id = i.intake_id
        ) AS section_count,

        (
          SELECT COUNT(*)
          FROM proctor_groups pg
          WHERE pg.intake_id = i.intake_id
        ) AS group_count

     FROM intakes i
     ORDER BY i.academic_year DESC`
  );

  return rows.map((row) => ({
    intakeId: row.intake_id,
    academicYear: row.academic_year,
    status: row.status,
    createdAt: row.created_at,
    finalizedAt: row.finalized_at,
    studentCount: Number(row.student_count),
    sectionCount: Number(row.section_count),
    groupCount: Number(row.group_count),
  }));
}

// Read-only preview of all data affected by deleting one registration year.
async function getRegistrationYearDeletionPreview(intakeId) {
  const id = validateIntakeId(intakeId);

  const [intakeRows] = await pool.execute(
    `SELECT
        intake_id,
        academic_year,
        status,
        created_at,
        finalized_at
     FROM intakes
     WHERE intake_id = ?
     LIMIT 1`,
    [id]
  );

  if (intakeRows.length === 0) {
    throw createError("Registration year not found.", 404);
  }

  const studentScope = `
    SELECT intake_student_id
    FROM intake_students
    WHERE intake_id = ?
  `;

  const groupScope = `
    SELECT group_id
    FROM proctor_groups
    WHERE intake_id = ?
  `;

  const surveyScope = `
    SELECT student_survey_id
    FROM student_surveys
    WHERE intake_student_id IN (${studentScope})
       OR survey_session_id IN (
         SELECT survey_session_id
         FROM survey_sessions
         WHERE group_id IN (${groupScope})
       )
  `;

  const placementScope = `
    SELECT placement_record_id
    FROM student_placement_records
    WHERE intake_student_id IN (${studentScope})
  `;

  const queries = {
    students: {
      sql: `SELECT COUNT(*) AS total
            FROM intake_students
            WHERE intake_id = ?`,
    },

    sections: {
      sql: `SELECT COUNT(DISTINCT section) AS total
            FROM intake_students
            WHERE intake_id = ?`,
    },

    groups: {
      sql: `SELECT COUNT(*) AS total
            FROM proctor_groups
            WHERE intake_id = ?`,
    },

    groupMemberships: {
      sql: `SELECT COUNT(*) AS total
            FROM group_memberships gm
            INNER JOIN proctor_groups pg
              ON pg.group_id = gm.group_id
            WHERE pg.intake_id = ?`,
    },

    proctorGroupAssignments: {
      sql: `SELECT COUNT(*) AS total
            FROM proctor_group_assignments pga
            INNER JOIN proctor_groups pg
              ON pg.group_id = pga.group_id
            WHERE pg.intake_id = ?`,
    },

    announcements: {
      sql: `SELECT COUNT(*) AS total
            FROM announcements a
            WHERE a.intake_id = ?
               OR a.group_id IN (${groupScope})`,
      params: [id, id],
    },

    attendanceUploads: {
      sql: `SELECT COUNT(*) AS total
            FROM attendance_uploads
            WHERE intake_id = ?`,
    },

    attendanceRecords: {
      sql: `SELECT COUNT(*) AS total
            FROM student_attendance sa
            INNER JOIN intake_students ist
              ON ist.intake_student_id = sa.intake_student_id
            WHERE ist.intake_id = ?`,
    },

    attendanceEmailNotifications: {
      sql: `SELECT COUNT(*) AS total
            FROM attendance_email_notifications n
            WHERE n.intake_student_id IN (${studentScope})
               OR n.attendance_upload_id IN (
                 SELECT attendance_upload_id
                 FROM attendance_uploads
                 WHERE intake_id = ?
               )`,
      params: [id, id],
    },

    semesterRecords: {
      sql: `SELECT COUNT(*) AS total
            FROM student_semester_records sr
            INNER JOIN intake_students ist
              ON ist.intake_student_id = sr.intake_student_id
            WHERE ist.intake_id = ?`,
    },

    semesterSubjects: {
      sql: `SELECT COUNT(*) AS total
            FROM student_semester_subjects ss
            INNER JOIN student_semester_records sr
              ON sr.semester_record_id = ss.semester_record_id
            INNER JOIN intake_students ist
              ON ist.intake_student_id = sr.intake_student_id
            WHERE ist.intake_id = ?`,
    },

    subjectAssessments: {
      sql: `SELECT COUNT(*) AS total
            FROM student_subject_assessments asa
            INNER JOIN student_semester_subjects ss
              ON ss.semester_subject_id = asa.semester_subject_id
            INNER JOIN student_semester_records sr
              ON sr.semester_record_id = ss.semester_record_id
            INNER JOIN intake_students ist
              ON ist.intake_student_id = sr.intake_student_id
            WHERE ist.intake_id = ?`,
    },

    subjectAttendance: {
      sql: `SELECT COUNT(*) AS total
            FROM student_subject_attendance ssa
            INNER JOIN student_semester_subjects ss
              ON ss.semester_subject_id = ssa.semester_subject_id
            INNER JOIN student_semester_records sr
              ON sr.semester_record_id = ss.semester_record_id
            INNER JOIN intake_students ist
              ON ist.intake_student_id = sr.intake_student_id
            WHERE ist.intake_id = ?`,
    },

    semesterProgression: {
      sql: `SELECT COUNT(*) AS total
            FROM student_semester_progression
            WHERE intake_student_id IN (${studentScope})`,
    },

    completionBatches: {
      sql: `SELECT COUNT(*) AS total
            FROM semester_completion_batches
            WHERE group_id IN (${groupScope})`,
    },

    progressionDecisions: {
      sql: `SELECT COUNT(*) AS total
            FROM semester_progression_decisions
            WHERE intake_student_id IN (${studentScope})
               OR completion_batch_id IN (
                 SELECT completion_batch_id
                 FROM semester_completion_batches
                 WHERE group_id IN (${groupScope})
               )`,
      params: [id, id],
    },

    surveySessions: {
      sql: `SELECT COUNT(*) AS total
            FROM survey_sessions
            WHERE group_id IN (${groupScope})`,
    },

    studentSurveySubmissions: {
      sql: `SELECT COUNT(*) AS total
            FROM student_surveys
            WHERE intake_student_id IN (${studentScope})
               OR survey_session_id IN (
                 SELECT survey_session_id
                 FROM survey_sessions
                 WHERE group_id IN (${groupScope})
               )`,
      params: [id, id],
    },

    surveyAnswers: {
      sql: `SELECT COUNT(*) AS total
            FROM student_survey_answers
            WHERE student_survey_id IN (${surveyScope})`,
      params: [id, id],
    },

    parentInteractions: {
      sql: `SELECT COUNT(*) AS total
            FROM parent_interactions
            WHERE intake_student_id IN (${studentScope})`,
    },

    proctorMeetings: {
      sql: `SELECT COUNT(*) AS total
            FROM proctor_meetings
            WHERE group_id IN (${groupScope})
               OR intake_student_id IN (${studentScope})`,
      params: [id, id],
    },

    proctorHodMeetings: {
      sql: `SELECT COUNT(*) AS total
            FROM proctor_hod_meetings
            WHERE group_id IN (${groupScope})`,
    },

    achievements: {
      sql: `SELECT COUNT(*) AS total
            FROM student_achievements
            WHERE intake_student_id IN (${studentScope})`,
    },

    activities: {
      sql: `SELECT COUNT(*) AS total
            FROM student_activities
            WHERE intake_student_id IN (${studentScope})`,
    },

    clubDetails: {
      sql: `SELECT COUNT(*) AS total
            FROM student_club_details
            WHERE intake_student_id IN (${studentScope})`,
    },

    placementRecords: {
      sql: `SELECT COUNT(*) AS total
            FROM student_placement_records
            WHERE intake_student_id IN (${studentScope})`,
    },

    placementActivities: {
      sql: `SELECT COUNT(*) AS total
            FROM student_placement_activities
            WHERE placement_record_id IN (${placementScope})`,
      params: [id],
    },

    semesterAchievements: {
      sql: `SELECT COUNT(*) AS total
            FROM student_semester_achievements
            WHERE intake_student_id IN (${studentScope})`,
    },

    studentsToDelete: {
      sql: `SELECT COUNT(*) AS total
            FROM intake_students ist
            WHERE ist.intake_id = ?
              AND NOT EXISTS (
                SELECT 1
                FROM intake_students other
                WHERE other.student_id = ist.student_id
                  AND other.intake_id <> ist.intake_id
              )`,
      params: [id],
    },

    studentsToPreserve: {
      sql: `SELECT COUNT(*) AS total
            FROM intake_students ist
            WHERE ist.intake_id = ?
              AND EXISTS (
                SELECT 1
                FROM intake_students other
                WHERE other.student_id = ist.student_id
                  AND other.intake_id <> ist.intake_id
              )`,
      params: [id],
    },

    announcementAttachments: {
      sql: `SELECT COUNT(*) AS total
            FROM announcements a
            WHERE a.attachment_path IS NOT NULL
              AND (
                a.intake_id = ?
                OR a.group_id IN (${groupScope})
              )`,
      params: [id, id],
    },

    achievementAttachments: {
      sql: `SELECT COUNT(*) AS total
            FROM student_achievements
            WHERE attachment_path IS NOT NULL
              AND intake_student_id IN (${studentScope})`,
    },

    activityAttachments: {
      sql: `SELECT COUNT(*) AS total
            FROM student_activities
            WHERE attachment_path IS NOT NULL
              AND intake_student_id IN (${studentScope})`,
    },

    placementAttachments: {
      sql: `SELECT COUNT(*) AS total
            FROM student_placement_records
            WHERE offer_letter_path IS NOT NULL
              AND intake_student_id IN (${studentScope})`,
    },

    personalPhotosToDelete: {
      sql: `SELECT COUNT(*) AS total
            FROM student_personal_details spd
            INNER JOIN intake_students ist
              ON ist.student_id = spd.student_id
            WHERE ist.intake_id = ?
              AND spd.photo_path IS NOT NULL
              AND NOT EXISTS (
                SELECT 1
                FROM intake_students other
                WHERE other.student_id = ist.student_id
                  AND other.intake_id <> ist.intake_id
              )`,
      params: [id],
    },

    profilePhotosToDelete: {
      sql: `SELECT COUNT(*) AS total
            FROM users u
            INNER JOIN students s
              ON s.user_id = u.user_id
            INNER JOIN intake_students ist
              ON ist.student_id = s.student_id
            WHERE ist.intake_id = ?
              AND u.role = 'student'
              AND u.profile_photo_path IS NOT NULL
              AND NOT EXISTS (
                SELECT 1
                FROM intake_students other
                WHERE other.student_id = ist.student_id
                  AND other.intake_id <> ist.intake_id
              )`,
      params: [id],
    },
  };

  const countEntries = await Promise.all(
    Object.entries(queries).map(async ([key, query]) => {
      const count = await getCount(
        query.sql,
        query.params || [id]
      );

      return [key, count];
    })
  );

  const counts = Object.fromEntries(countEntries);

  const intake = intakeRows[0];

  return {
    intake: {
      intakeId: intake.intake_id,
      academicYear: intake.academic_year,
      status: intake.status,
      createdAt: intake.created_at,
      finalizedAt: intake.finalized_at,
    },

    counts: {
      students: counts.students,
      studentsToDelete: counts.studentsToDelete,
      studentsToPreserve: counts.studentsToPreserve,
      sections: counts.sections,
      groups: counts.groups,
      groupMemberships: counts.groupMemberships,
      proctorGroupAssignments: counts.proctorGroupAssignments,
      announcements: counts.announcements,

      attendanceUploads: counts.attendanceUploads,
      attendanceRecords: counts.attendanceRecords,
      attendanceEmailNotifications:
        counts.attendanceEmailNotifications,

      semesterRecords: counts.semesterRecords,
      semesterSubjects: counts.semesterSubjects,
      subjectAssessments: counts.subjectAssessments,
      subjectAttendance: counts.subjectAttendance,
      semesterProgression: counts.semesterProgression,
      completionBatches: counts.completionBatches,
      progressionDecisions: counts.progressionDecisions,

      surveySessions: counts.surveySessions,
      studentSurveySubmissions: counts.studentSurveySubmissions,
      surveyAnswers: counts.surveyAnswers,

      parentInteractions: counts.parentInteractions,
      proctorMeetings: counts.proctorMeetings,
      proctorHodMeetings: counts.proctorHodMeetings,

      achievements: counts.achievements,
      activities: counts.activities,
      clubDetails: counts.clubDetails,
      placementRecords: counts.placementRecords,
      placementActivities: counts.placementActivities,
      semesterAchievements: counts.semesterAchievements,
    },

    files: {
      announcementAttachments: counts.announcementAttachments,
      achievementAttachments: counts.achievementAttachments,
      activityAttachments: counts.activityAttachments,
      placementAttachments: counts.placementAttachments,
      personalPhotosToDelete: counts.personalPhotosToDelete,
      profilePhotosToDelete: counts.profilePhotosToDelete,
    },

    preservedData: {
      studentAccountsInOtherRegistrationYears:
        counts.studentsToPreserve,
      surveyTemplates: "Preserved",
      surveyQuestions: "Preserved",
      adminAccounts: "Preserved",
      proctorAccounts: "Preserved",
    },
  };
}

module.exports = {
  getRegistrationYears,
  getRegistrationYearDeletionPreview,
};
