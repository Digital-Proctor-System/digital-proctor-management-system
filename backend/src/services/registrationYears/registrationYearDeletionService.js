const fs = require("node:fs/promises");
const path = require("node:path");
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

function placeholders(values) {
  return values.map(() => "?").join(", ");
}

function uniqueIds(values) {
  return [...new Set(values.filter(
    (value) => value !== null && value !== undefined
  ))];
}

async function selectIds(connection, sql, params, column) {
  const [rows] = await connection.execute(sql, params);
  return uniqueIds(rows.map((row) => row[column]));
}

async function selectFilePaths(connection, sql, params = []) {
  const [rows] = await connection.execute(sql, params);

  return rows
    .map((row) => row.file_path)
    .filter((filePath) => typeof filePath === "string" && filePath.trim());
}

async function deleteRowsByIds(
  connection,
  deletedCounts,
  countKey,
  table,
  column,
  ids
) {
  if (!ids.length) {
    deletedCounts[countKey] = 0;
    return;
  }

  const sql = `
    DELETE FROM \`${table}\`
    WHERE \`${column}\` IN (${placeholders(ids)})
  `;

  const [result] = await connection.execute(sql, ids);
  deletedCounts[countKey] = result.affectedRows;
}

async function deleteUsingCondition(
  connection,
  deletedCounts,
  countKey,
  sql,
  params
) {
  const [result] = await connection.execute(sql, params);
  deletedCounts[countKey] = result.affectedRows;
}

function resolveStoredUploadPath(storedPath) {
  if (typeof storedPath !== "string" || !storedPath.trim()) {
    return null;
  }

  let normalized = storedPath.trim().replace(/\\/g, "/");
  normalized = normalized.replace(/^\/+/, "");

  const parts = normalized.split("/");

  const allowedDirectories = new Set([
    "announcements",
    "achievements",
    "activities",
    "placements",
    "profile-photos",
  ]);

  if (
    parts.length < 3 ||
    parts[0] !== "uploads" ||
    !allowedDirectories.has(parts[1]) ||
    parts.some((part) => part === "." || part === "..")
  ) {
    return null;
  }

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const absolutePath = path.resolve(process.cwd(), ...parts);

  if (!absolutePath.startsWith(uploadsRoot + path.sep)) {
    return null;
  }

  return absolutePath;
}

// Remove only known uploaded files, and only after the database transaction
// has committed successfully.
async function cleanupStoredFiles(storedPaths) {
  const uniquePaths = [...new Set(storedPaths)];
  const result = {
    deleted: 0,
    alreadyMissing: 0,
    skippedUnsafe: 0,
    failed: 0,
  };

  for (const storedPath of uniquePaths) {
    const absolutePath = resolveStoredUploadPath(storedPath);

    if (!absolutePath) {
      result.skippedUnsafe++;
      continue;
    }

    try {
      await fs.unlink(absolutePath);
      result.deleted++;
    } catch (error) {
      if (error.code === "ENOENT") {
        result.alreadyMissing++;
      } else {
        result.failed++;
        console.error(
          "Registration year file cleanup error:",
          error.message
        );
      }
    }
  }

  return result;
}

async function deleteRegistrationYear(intakeId, confirmation) {
  const id = validateIntakeId(intakeId);

  const connection = await pool.getConnection();

  let filePaths = [];
  let academicYear;
  let deletedCounts = {};
  let preservedStudentAccounts = 0;

  try {
    await connection.beginTransaction();

    // Lock the selected registration year.
    const [intakeRows] = await connection.execute(
      `SELECT intake_id, academic_year
       FROM intakes
       WHERE intake_id = ?
       LIMIT 1
       FOR UPDATE`,
      [id]
    );

    if (intakeRows.length === 0) {
      throw createError("Registration year not found.", 404);
    }

    academicYear = intakeRows[0].academic_year;

    const expectedConfirmation = `delete ${academicYear}`;

    if (
      typeof confirmation !== "string" ||
      confirmation.trim() !== expectedConfirmation
    ) {
      throw createError(
        `Confirmation does not match. Type "${expectedConfirmation}" exactly.`
      );
    }

    // Lock all intake-specific student and group records.
    const [intakeStudentRows] = await connection.execute(
      `SELECT intake_student_id, student_id
       FROM intake_students
       WHERE intake_id = ?
       FOR UPDATE`,
      [id]
    );

    const [groupRows] = await connection.execute(
      `SELECT group_id
       FROM proctor_groups
       WHERE intake_id = ?
       FOR UPDATE`,
      [id]
    );

    const intakeStudentIds = uniqueIds(
      intakeStudentRows.map((row) => row.intake_student_id)
    );

    const allStudentIds = uniqueIds(
      intakeStudentRows.map((row) => row.student_id)
    );

    const groupIds = uniqueIds(
      groupRows.map((row) => row.group_id)
    );

    // Lock student records so another registration year cannot be added
    // to the same students while this deletion is in progress.
    if (allStudentIds.length) {
      await connection.execute(
        `SELECT student_id
         FROM students
         WHERE student_id IN (${placeholders(allStudentIds)})
         FOR UPDATE`,
        allStudentIds
      );
    }

    // Identify student records that can safely be removed.
    // Students associated with another registration year are preserved.
    // Students with memberships outside the selected year's groups are
    // also preserved.
    let candidateStudentIds = [];

    if (intakeStudentIds.length) {
      const [candidateRows] = await connection.execute(
        `SELECT ist.student_id
         FROM intake_students ist
         WHERE ist.intake_id = ?

           AND NOT EXISTS (
             SELECT 1
             FROM intake_students other
             WHERE other.student_id = ist.student_id
               AND other.intake_id <> ist.intake_id
           )

           AND NOT EXISTS (
             SELECT 1
             FROM group_memberships gm
             WHERE gm.student_id = ist.student_id
               AND gm.group_id NOT IN (
                 SELECT pg.group_id
                 FROM proctor_groups pg
                 WHERE pg.intake_id = ?
               )
           )`,
        [id, id]
      );

      candidateStudentIds = uniqueIds(
        candidateRows.map((row) => row.student_id)
      );
    }

    // Collect intake-specific attachment paths before deleting their rows.
    if (groupIds.length) {
      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT attachment_path AS file_path
           FROM announcements
           WHERE attachment_path IS NOT NULL
             AND (
               intake_id = ?
               OR group_id IN (${placeholders(groupIds)})
             )`,
          [id, ...groupIds]
        )
      );
    } else {
      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT attachment_path AS file_path
           FROM announcements
           WHERE intake_id = ?
             AND attachment_path IS NOT NULL`,
          [id]
        )
      );
    }

    if (intakeStudentIds.length) {
      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT attachment_path AS file_path
           FROM student_achievements
           WHERE intake_student_id IN (${placeholders(intakeStudentIds)})
             AND attachment_path IS NOT NULL`,
          intakeStudentIds
        )
      );

      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT attachment_path AS file_path
           FROM student_activities
           WHERE intake_student_id IN (${placeholders(intakeStudentIds)})
             AND attachment_path IS NOT NULL`,
          intakeStudentIds
        )
      );

      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT offer_letter_path AS file_path
           FROM student_placement_records
           WHERE intake_student_id IN (${placeholders(intakeStudentIds)})
             AND offer_letter_path IS NOT NULL`,
          intakeStudentIds
        )
      );
    }

    // Find IDs needed to remove dependent records in the correct order.
    const attendanceUploadIds = await selectIds(
      connection,
      `SELECT attendance_upload_id
       FROM attendance_uploads
       WHERE intake_id = ?`,
      [id],
      "attendance_upload_id"
    );

    const semesterRecordIds = intakeStudentIds.length
      ? await selectIds(
          connection,
          `SELECT semester_record_id
           FROM student_semester_records
           WHERE intake_student_id IN (${placeholders(intakeStudentIds)})`,
          intakeStudentIds,
          "semester_record_id"
        )
      : [];

    const semesterSubjectIds = semesterRecordIds.length
      ? await selectIds(
          connection,
          `SELECT semester_subject_id
           FROM student_semester_subjects
           WHERE semester_record_id IN (${placeholders(semesterRecordIds)})`,
          semesterRecordIds,
          "semester_subject_id"
        )
      : [];

    const surveySessionIds = groupIds.length
      ? await selectIds(
          connection,
          `SELECT survey_session_id
           FROM survey_sessions
           WHERE group_id IN (${placeholders(groupIds)})`,
          groupIds,
          "survey_session_id"
        )
      : [];

    const studentSurveyIds =
      intakeStudentIds.length || surveySessionIds.length
        ? await selectIds(
            connection,
            `SELECT student_survey_id
             FROM student_surveys
             WHERE ${
               intakeStudentIds.length
                 ? `intake_student_id IN (${placeholders(intakeStudentIds)})`
                 : "1 = 0"
             }
             OR ${
               surveySessionIds.length
                 ? `survey_session_id IN (${placeholders(surveySessionIds)})`
                 : "1 = 0"
             }`,
            [...intakeStudentIds, ...surveySessionIds],
            "student_survey_id"
          )
        : [];

    const completionBatchIds = groupIds.length
      ? await selectIds(
          connection,
          `SELECT completion_batch_id
           FROM semester_completion_batches
           WHERE group_id IN (${placeholders(groupIds)})`,
          groupIds,
          "completion_batch_id"
        )
      : [];

    const placementRecordIds = intakeStudentIds.length
      ? await selectIds(
          connection,
          `SELECT placement_record_id
           FROM student_placement_records
           WHERE intake_student_id IN (${placeholders(intakeStudentIds)})`,
          intakeStudentIds,
          "placement_record_id"
        )
      : [];

    deletedCounts = {};

    // Delete announcements first. This also removes any references from
    // announcements.created_by_user_id before eligible student accounts
    // are considered for deletion.
    if (groupIds.length) {
      await deleteUsingCondition(
        connection,
        deletedCounts,
        "announcements",
        `DELETE FROM announcements
         WHERE intake_id = ?
            OR group_id IN (${placeholders(groupIds)})`,
        [id, ...groupIds]
      );
    } else {
      await deleteUsingCondition(
        connection,
        deletedCounts,
        "announcements",
        `DELETE FROM announcements WHERE intake_id = ?`,
        [id]
      );
    }

    // Only delete a student account if it is not shared with another
    // registration year and has no other database relationships.
    let deletableStudentIds = [];
    let deletableUserIds = [];

    if (candidateStudentIds.length) {
      const [safeStudentRows] = await connection.execute(
        `SELECT
            s.student_id,
            s.user_id,
            u.profile_photo_path

         FROM students s

         INNER JOIN users u
            ON u.user_id = s.user_id

         WHERE s.student_id IN (${placeholders(candidateStudentIds)})
           AND u.role = 'student'

           AND NOT EXISTS (
             SELECT 1 FROM admins a
             WHERE a.user_id = u.user_id
           )

           AND NOT EXISTS (
             SELECT 1 FROM proctors p
             WHERE p.user_id = u.user_id
           )

           AND NOT EXISTS (
             SELECT 1 FROM admin_invitations ai
             WHERE ai.accepted_user_id = u.user_id
           )

           AND NOT EXISTS (
             SELECT 1 FROM proctor_invitations pi
             WHERE pi.accepted_user_id = u.user_id
           )

           AND NOT EXISTS (
             SELECT 1 FROM announcements a
             WHERE a.created_by_user_id = u.user_id
           )

         FOR UPDATE`,
        candidateStudentIds
      );

      deletableStudentIds = uniqueIds(
        safeStudentRows.map((row) => row.student_id)
      );

      deletableUserIds = uniqueIds(
        safeStudentRows.map((row) => row.user_id)
      );

      filePaths.push(
        ...safeStudentRows
          .map((row) => row.profile_photo_path)
          .filter(Boolean)
      );
    }

    // Personal details and profile photos are shared across registration
    // years, so collect them only for students whose accounts will be deleted.
    if (deletableStudentIds.length) {
      filePaths.push(
        ...await selectFilePaths(
          connection,
          `SELECT photo_path AS file_path
           FROM student_personal_details
           WHERE student_id IN (${placeholders(deletableStudentIds)})
             AND photo_path IS NOT NULL`,
          deletableStudentIds
        )
      );
    }

    // Begin deletion of dependent records.
    const notificationConditions = [];
    const notificationParams = [];

    if (intakeStudentIds.length) {
      notificationConditions.push(
        `intake_student_id IN (${placeholders(intakeStudentIds)})`
      );
      notificationParams.push(...intakeStudentIds);
    }

    if (attendanceUploadIds.length) {
      notificationConditions.push(
        `attendance_upload_id IN (${placeholders(attendanceUploadIds)})`
      );
      notificationParams.push(...attendanceUploadIds);
    }

    if (notificationConditions.length) {
      await deleteUsingCondition(
        connection,
        deletedCounts,
        "attendanceEmailNotifications",
        `DELETE FROM attendance_email_notifications
         WHERE ${notificationConditions.join(" OR ")}`,
        notificationParams
      );
    } else {
      deletedCounts.attendanceEmailNotifications = 0;
    }

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "attendanceRecords",
      "student_attendance",
      "intake_student_id",
      intakeStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "parentInteractions",
      "parent_interactions",
      "intake_student_id",
      intakeStudentIds
    );

    const meetingConditions = [];
    const meetingParams = [];

    if (groupIds.length) {
      meetingConditions.push(
        `group_id IN (${placeholders(groupIds)})`
      );
      meetingParams.push(...groupIds);
    }

    if (intakeStudentIds.length) {
      meetingConditions.push(
        `intake_student_id IN (${placeholders(intakeStudentIds)})`
      );
      meetingParams.push(...intakeStudentIds);
    }

    if (meetingConditions.length) {
      await deleteUsingCondition(
        connection,
        deletedCounts,
        "proctorMeetings",
        `DELETE FROM proctor_meetings
         WHERE ${meetingConditions.join(" OR ")}`,
        meetingParams
      );
    } else {
      deletedCounts.proctorMeetings = 0;
    }

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "achievements",
      "student_achievements",
      "intake_student_id",
      intakeStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "activities",
      "student_activities",
      "intake_student_id",
      intakeStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "clubDetails",
      "student_club_details",
      "intake_student_id",
      intakeStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "semesterAchievements",
      "student_semester_achievements",
      "intake_student_id",
      intakeStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "placementActivities",
      "student_placement_activities",
      "placement_record_id",
      placementRecordIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "placementRecords",
      "student_placement_records",
      "placement_record_id",
      placementRecordIds
    );

    // Survey answers must be deleted before survey submissions.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "surveyAnswers",
      "student_survey_answers",
      "student_survey_id",
      studentSurveyIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "studentSurveySubmissions",
      "student_surveys",
      "student_survey_id",
      studentSurveyIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "surveySessions",
      "survey_sessions",
      "survey_session_id",
      surveySessionIds
    );

    // Progression decisions reference both students and completion batches.
    const decisionConditions = [];
    const decisionParams = [];

    if (intakeStudentIds.length) {
      decisionConditions.push(
        `intake_student_id IN (${placeholders(intakeStudentIds)})`
      );
      decisionParams.push(...intakeStudentIds);
    }

    if (completionBatchIds.length) {
      decisionConditions.push(
        `completion_batch_id IN (${placeholders(completionBatchIds)})`
      );
      decisionParams.push(...completionBatchIds);
    }

    if (decisionConditions.length) {
      await deleteUsingCondition(
        connection,
        deletedCounts,
        "progressionDecisions",
        `DELETE FROM semester_progression_decisions
         WHERE ${decisionConditions.join(" OR ")}`,
        decisionParams
      );
    } else {
      deletedCounts.progressionDecisions = 0;
    }

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "completionBatches",
      "semester_completion_batches",
      "completion_batch_id",
      completionBatchIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "semesterProgression",
      "student_semester_progression",
      "intake_student_id",
      intakeStudentIds
    );

    // Delete child subject data before semester subjects and records.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "subjectAssessments",
      "student_subject_assessments",
      "semester_subject_id",
      semesterSubjectIds
    );

    // Legacy table retained for compatibility. Current attendance is stored
    // in student_attendance and was deleted above.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "legacySubjectAttendance",
      "student_subject_attendance",
      "semester_subject_id",
      semesterSubjectIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "semesterSubjects",
      "student_semester_subjects",
      "semester_subject_id",
      semesterSubjectIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "semesterRecords",
      "student_semester_records",
      "semester_record_id",
      semesterRecordIds
    );

    // Remove all group-specific links before deleting groups.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "groupMemberships",
      "group_memberships",
      "group_id",
      groupIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "proctorGroupAssignments",
      "proctor_group_assignments",
      "group_id",
      groupIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "proctorHodMeetings",
      "proctor_hod_meetings",
      "group_id",
      groupIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "groups",
      "proctor_groups",
      "group_id",
      groupIds
    );

    // Attendance records and notifications have already been removed.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "attendanceUploads",
      "attendance_uploads",
      "attendance_upload_id",
      attendanceUploadIds
    );

    // Delete intake student links only after every dependent record is gone.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "intakeStudentRecords",
      "intake_students",
      "intake_student_id",
      intakeStudentIds
    );

    // The parent intake can now be removed.
    await deleteUsingCondition(
      connection,
      deletedCounts,
      "intake",
      `DELETE FROM intakes WHERE intake_id = ?`,
      [id]
    );

    // Delete only eligible student records and their user accounts.
    // Shared accounts and accounts with other references remain untouched.
    await deleteRowsByIds(
      connection,
      deletedCounts,
      "studentAccounts",
      "students",
      "student_id",
      deletableStudentIds
    );

    await deleteRowsByIds(
      connection,
      deletedCounts,
      "userAccounts",
      "users",
      "user_id",
      deletableUserIds
    );

    const allStudentIdCount = allStudentIds.length;

    preservedStudentAccounts = Math.max(
      0,
      allStudentIdCount - deletedCounts.studentAccounts
    );

    await connection.commit();

  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Registration year rollback error:", rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }

  // Files are deleted only after the database transaction has committed.
  const fileCleanup = await cleanupStoredFiles(filePaths);

  return {
    intakeId: Number(id),
    academicYear,
    deletedCounts,
    preservedStudentAccounts,
    preservedData: {
      surveyTemplates: true,
      surveyQuestions: true,
      adminAccounts: true,
      proctorAccounts: true,
    },
    fileCleanup,
  };
}

module.exports = {
  deleteRegistrationYear,
};
