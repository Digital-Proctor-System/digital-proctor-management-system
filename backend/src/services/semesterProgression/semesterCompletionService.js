const pool = require("../../config/database");

const VALID_OUTCOMES = [
  "promoted",
  "promoted_with_backlog",
  "repeating",
];

// Retrieve students in the selected semester from a Proctor's group.
async function getEligibleGroupStudents({
  groupId,
  semesterNumber,
  proctorId,
}) {
  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 3 ||
    semesterNumber > 8
  ) {
    throw new Error("Invalid semester number.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Verify that this Proctor currently owns the group.
    const [assignments] = await connection.execute(
      `SELECT
         pg.group_id,
         pg.intake_id
       FROM proctor_groups pg
       INNER JOIN proctor_group_assignments pga
         ON pga.group_id = pg.group_id
       WHERE pg.group_id = ?
         AND pga.proctor_id = ?
         AND pga.end_date IS NULL
         AND pga.start_date <= CURRENT_DATE
       FOR UPDATE`,
      [groupId, proctorId]
    );

    if (assignments.length === 0) {
      throw new Error("You are not assigned to this group.");
    }

    const intakeId = assignments[0].intake_id;

    // Initialize progression records for active group members.
    // Resolve intake_student_id through the correct registration year.
    await connection.execute(
      `INSERT IGNORE INTO student_semester_progression
        (intake_student_id, current_semester_number)
       SELECT
         ist.intake_student_id,
         3
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = ?
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL`,
      [intakeId, groupId]
    );

    // Retrieve students currently studying in the selected semester.
    const [students] = await connection.execute(
      `SELECT
         ist.intake_student_id,
         s.student_id,
         s.usn,
         s.full_name,
         isp.current_semester_number
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = ?
       INNER JOIN students s
         ON s.student_id = ist.student_id
       INNER JOIN student_semester_progression isp
         ON isp.intake_student_id = ist.intake_student_id
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL
         AND isp.current_semester_number = ?
       ORDER BY s.usn`,
      [intakeId, groupId, semesterNumber]
    );

    await connection.commit();

    return students;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Create a completion batch and immediately apply selected students' outcomes.
async function createSemesterCompletionBatch({
  groupId,
  semesterNumber,
  proctorId,
  decisions,
}) {
  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 3 ||
    semesterNumber > 8
  ) {
    throw new Error("Invalid semester number.");
  }

  if (!Array.isArray(decisions) || decisions.length === 0) {
    throw new Error("Select at least one student to process.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Verify and lock the Proctor's current group assignment.
    const [assignments] = await connection.execute(
      `SELECT
         pg.group_id,
         pg.intake_id
       FROM proctor_groups pg
       INNER JOIN proctor_group_assignments pga
         ON pga.group_id = pg.group_id
       WHERE pg.group_id = ?
         AND pga.proctor_id = ?
         AND pga.end_date IS NULL
         AND pga.start_date <= CURRENT_DATE
       FOR UPDATE`,
      [groupId, proctorId]
    );

    if (assignments.length === 0) {
      throw new Error("You are not assigned to this group.");
    }

    const intakeId = assignments[0].intake_id;

    // Initialize missing semester progression records for active members.
    await connection.execute(
      `INSERT IGNORE INTO student_semester_progression
        (intake_student_id, current_semester_number)
       SELECT
         ist.intake_student_id,
         3
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = ?
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL`,
      [intakeId, groupId]
    );

    // Retrieve and lock students currently eligible for this semester.
    const [eligibleStudents] = await connection.execute(
      `SELECT
         ist.intake_student_id,
         isp.current_semester_number
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = ?
       INNER JOIN student_semester_progression isp
         ON isp.intake_student_id = ist.intake_student_id
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL
         AND isp.current_semester_number = ?
       FOR UPDATE`,
      [intakeId, groupId, semesterNumber]
    );

    if (eligibleStudents.length === 0) {
      throw new Error(
        "No students are currently eligible for this semester."
      );
    }

    const eligibleIds = new Set(
      eligibleStudents.map((student) =>
        Number(student.intake_student_id)
      )
    );

    const submittedIds = new Set();

    // Validate only the students selected by the Proctor.
    for (const decision of decisions) {
      const intakeStudentId = Number(decision.intakeStudentId);

      if (
        !Number.isSafeInteger(intakeStudentId) ||
        !eligibleIds.has(intakeStudentId) ||
        submittedIds.has(intakeStudentId)
      ) {
        throw new Error(
          "The submitted student list contains an invalid or duplicate student."
        );
      }

      if (!VALID_OUTCOMES.includes(decision.proposedOutcome)) {
        throw new Error("Invalid progression outcome.");
      }

      if (
        decision.proctorRemarks !== undefined &&
        decision.proctorRemarks !== null &&
        (
          typeof decision.proctorRemarks !== "string" ||
          decision.proctorRemarks.length > 500
        )
      ) {
        throw new Error(
          "Proctor remarks must not exceed 500 characters."
        );
      }

      // Semester 8 cannot advance to a nonexistent semester 9.
      if (
        semesterNumber === 8 &&
        decision.proposedOutcome !== "repeating"
      ) {
        throw new Error(
          "Semester 8 progression is not configured yet."
        );
      }

      submittedIds.add(intakeStudentId);
    }

    // Create a batch containing the selected students only.
    const [batchResult] = await connection.execute(
      `INSERT INTO semester_completion_batches
        (group_id, semester_number, initiated_by_proctor_id, status)
       VALUES (?, ?, ?, 'completed')`,
      [groupId, semesterNumber, proctorId]
    );

    const completionBatchId = batchResult.insertId;

    // Save and apply each selected student's outcome.
    for (const decision of decisions) {
      const intakeStudentId = Number(decision.intakeStudentId);
      const outcome = decision.proposedOutcome;

      await connection.execute(
        `INSERT INTO semester_progression_decisions
          (
            completion_batch_id,
            intake_student_id,
            applied_outcome,
            decision_status,
            proctor_remarks
          )
         VALUES (?, ?, ?, 'applied', ?)`,
        [
          completionBatchId,
          intakeStudentId,
          outcome,
          decision.proctorRemarks?.trim() || null,
        ]
      );

      if (
        outcome === "promoted" ||
        outcome === "promoted_with_backlog"
      ) {
        // Move the selected student to the next semester.
        const [updateResult] = await connection.execute(
          `UPDATE student_semester_progression
           SET current_semester_number = ?
           WHERE intake_student_id = ?
             AND current_semester_number = ?`,
          [
            semesterNumber + 1,
            intakeStudentId,
            semesterNumber,
          ]
        );

        if (updateResult.affectedRows !== 1) {
          throw new Error(
            "Unable to update the semester of a selected student."
          );
        }
      }

      if (outcome === "repeating") {
        // Determine the next repeater attempt number.
        const [attemptRows] = await connection.execute(
          `SELECT COALESCE(MAX(attempt_number), 0) + 1
             AS next_attempt_number
           FROM student_semester_records
           WHERE intake_student_id = ?
             AND semester_number = ?
             AND attempt_type = 'repeater'`,
          [intakeStudentId, semesterNumber]
        );

        const nextAttemptNumber =
          Number(attemptRows[0].next_attempt_number);

        // Create a new repeater attempt without deleting the previous one.
        await connection.execute(
          `INSERT INTO student_semester_records
            (
              intake_student_id,
              semester_number,
              attempt_type,
              attempt_number
            )
           VALUES (?, ?, 'repeater', ?)`,
          [
            intakeStudentId,
            semesterNumber,
            nextAttemptNumber,
          ]
        );
      }

      // Unselected students are not included in this batch
      // and remain in their current semester.
    }

    await connection.commit();

    return {
      completionBatchId,
      groupId,
      semesterNumber,
      totalEligibleStudents: eligibleStudents.length,
      totalProcessedStudents: decisions.length,
      totalRemainingStudents:
        eligibleStudents.length - decisions.length,
      status: "completed",
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Process selected students across multiple groups and semesters
// within one atomic database transaction.
async function createSemesterCompletionBatches({
  proctorId,
  submissions,
}) {
  if (!Array.isArray(submissions) || submissions.length === 0) {
    throw new Error("At least one group progression submission is required.");
  }

  const groupIds = new Set();
  const batchKeys = new Set();
  const submittedStudentIds = new Set();

  // Validate the complete request before opening the transaction.
  for (const submission of submissions) {
    const groupId = Number(submission.groupId);
    const semesterNumber = Number(submission.semesterNumber);

    if (!Number.isSafeInteger(groupId) || groupId <= 0) {
      throw new Error("Invalid group ID.");
    }

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 3 ||
      semesterNumber > 8
    ) {
      throw new Error("Invalid semester number.");
    }

    const batchKey = `${groupId}:${semesterNumber}`;

    if (batchKeys.has(batchKey)) {
      throw new Error("Duplicate group and semester submission.");
    }

    batchKeys.add(batchKey);
    groupIds.add(groupId);

    if (!Array.isArray(submission.decisions) ||
        submission.decisions.length === 0) {
      throw new Error(
        "Select at least one student in every submitted group and semester."
      );
    }

    for (const decision of submission.decisions) {
      const intakeStudentId = Number(decision.intakeStudentId);

      if (
        !Number.isSafeInteger(intakeStudentId) ||
        intakeStudentId <= 0 ||
        submittedStudentIds.has(intakeStudentId)
      ) {
        throw new Error(
          "The submitted student list contains an invalid or duplicate student."
        );
      }

      if (!VALID_OUTCOMES.includes(decision.proposedOutcome)) {
        throw new Error("Invalid progression outcome.");
      }

      if (
        semesterNumber === 8 &&
        decision.proposedOutcome !== "repeating"
      ) {
        throw new Error(
          "Semester 8 progression is not configured yet."
        );
      }

      if (
        decision.proctorRemarks !== undefined &&
        decision.proctorRemarks !== null &&
        (
          typeof decision.proctorRemarks !== "string" ||
          decision.proctorRemarks.length > 500
        )
      ) {
        throw new Error(
          "Proctor remarks must not exceed 500 characters."
        );
      }

      submittedStudentIds.add(intakeStudentId);
    }
  }

  // Only one group can be processed per submission.
  if (groupIds.size !== 1) {
    throw new Error("Please process one group at a time.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const selectedGroupIds = Array.from(groupIds);
    const placeholders = selectedGroupIds.map(() => "?").join(", ");

    // Verify and lock every selected group's current assignment.
    const [assignments] = await connection.execute(
      `SELECT
         pg.group_id,
         pg.intake_id,
         pga.assignment_id
       FROM proctor_group_assignments pga
       INNER JOIN proctor_groups pg
         ON pg.group_id = pga.group_id
       WHERE pga.proctor_id = ?
         AND pga.group_id IN (${placeholders})
         AND pga.end_date IS NULL
         AND pga.start_date <= CURRENT_DATE
       FOR UPDATE`,
      [proctorId, ...selectedGroupIds]
    );

    const intakeByGroup = new Map();

    for (const assignment of assignments) {
      const groupId = Number(assignment.group_id);

      if (intakeByGroup.has(groupId)) {
        throw new Error(
          "A selected group has multiple active Proctor assignments."
        );
      }

      intakeByGroup.set(groupId, Number(assignment.intake_id));
    }

    if (intakeByGroup.size !== selectedGroupIds.length) {
      throw new Error(
        "One or more selected groups are not currently assigned to you."
      );
    }

    // Initialize missing semester progression records.
    // Resolve intake_student_id using the correct registration year.
    await connection.execute(
      `INSERT IGNORE INTO student_semester_progression
        (intake_student_id, current_semester_number)
       SELECT
         ist.intake_student_id,
         3
       FROM group_memberships gm
       INNER JOIN proctor_groups pg
         ON pg.group_id = gm.group_id
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = pg.intake_id
       WHERE gm.group_id IN (${placeholders})
         AND gm.end_date IS NULL`,
      selectedGroupIds
    );

    // Retrieve and lock all active students in the selected groups.
    const [eligibleRows] = await connection.execute(
      `SELECT
         gm.group_id,
         ist.intake_student_id,
         isp.current_semester_number
       FROM group_memberships gm
       INNER JOIN proctor_groups pg
         ON pg.group_id = gm.group_id
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = pg.intake_id
       INNER JOIN student_semester_progression isp
         ON isp.intake_student_id = ist.intake_student_id
       WHERE gm.group_id IN (${placeholders})
         AND gm.end_date IS NULL
       FOR UPDATE`,
      selectedGroupIds
    );

    // Build eligibility sets for each group and semester.
    const eligibleByBatch = new Map();

    for (const student of eligibleRows) {
      const key =
        `${student.group_id}:${student.current_semester_number}`;

      if (!eligibleByBatch.has(key)) {
        eligibleByBatch.set(key, new Set());
      }

      eligibleByBatch.get(key).add(
        Number(student.intake_student_id)
      );
    }

    // Validate every selected student against current group membership
    // and their current semester.
    let totalEligibleStudents = 0;
    let totalProcessedStudents = 0;
    const validatedSubmissions = [];

    for (const submission of submissions) {
      const groupId = Number(submission.groupId);
      const semesterNumber = Number(submission.semesterNumber);
      const key = `${groupId}:${semesterNumber}`;

      const eligibleIds = eligibleByBatch.get(key) || new Set();

      if (eligibleIds.size === 0) {
        throw new Error(
          `No eligible students found in group ${groupId}, semester ${semesterNumber}.`
        );
      }

      totalEligibleStudents += eligibleIds.size;

      for (const decision of submission.decisions) {
        const intakeStudentId = Number(decision.intakeStudentId);

        if (!eligibleIds.has(intakeStudentId)) {
          throw new Error(
            "A selected student does not belong to the specified group and semester."
          );
        }
      }

      validatedSubmissions.push({
        groupId,
        semesterNumber,
        decisions: submission.decisions,
        eligibleCount: eligibleIds.size,
      });

      totalProcessedStudents += submission.decisions.length;
    }

    const batches = [];

    // Create separate completion batches for each group and semester.
    // All batches remain within this same transaction.
    for (const submission of validatedSubmissions) {
      const {
        groupId,
        semesterNumber,
        decisions,
        eligibleCount,
      } = submission;

      const [batchResult] = await connection.execute(
        `INSERT INTO semester_completion_batches
          (
            group_id,
            semester_number,
            initiated_by_proctor_id,
            status
          )
         VALUES (?, ?, ?, 'completed')`,
        [groupId, semesterNumber, proctorId]
      );

      const completionBatchId = batchResult.insertId;

      for (const decision of decisions) {
        const intakeStudentId = Number(decision.intakeStudentId);
        const outcome = decision.proposedOutcome;

        await connection.execute(
          `INSERT INTO semester_progression_decisions
            (
              completion_batch_id,
              intake_student_id,
              applied_outcome,
              decision_status,
              proctor_remarks
            )
           VALUES (?, ?, ?, 'applied', ?)`,
          [
            completionBatchId,
            intakeStudentId,
            outcome,
            decision.proctorRemarks?.trim() || null,
          ]
        );

        if (
          outcome === "promoted" ||
          outcome === "promoted_with_backlog"
        ) {
          const [updateResult] = await connection.execute(
            `UPDATE student_semester_progression
             SET current_semester_number = ?
             WHERE intake_student_id = ?
               AND current_semester_number = ?`,
            [
              semesterNumber + 1,
              intakeStudentId,
              semesterNumber,
            ]
          );

          if (updateResult.affectedRows !== 1) {
            throw new Error(
              "Unable to update a selected student's semester."
            );
          }
        }

        if (outcome === "repeating") {
          const [attemptRows] = await connection.execute(
            `SELECT COALESCE(MAX(attempt_number), 0) + 1
               AS next_attempt_number
             FROM student_semester_records
             WHERE intake_student_id = ?
               AND semester_number = ?
               AND attempt_type = 'repeater'`,
            [intakeStudentId, semesterNumber]
          );

          const nextAttemptNumber =
            Number(attemptRows[0].next_attempt_number);

          await connection.execute(
            `INSERT INTO student_semester_records
              (
                intake_student_id,
                semester_number,
                attempt_type,
                attempt_number
              )
             VALUES (?, ?, 'repeater', ?)`,
            [
              intakeStudentId,
              semesterNumber,
              nextAttemptNumber,
            ]
          );
        }
      }

      batches.push({
        completionBatchId,
        groupId,
        semesterNumber,
        totalEligibleStudents: eligibleCount,
        totalProcessedStudents: decisions.length,
        totalRemainingStudents:
          eligibleCount - decisions.length,
        status: "completed",
      });
    }

    await connection.commit();

    return {
      totalGroups: selectedGroupIds.length,
      totalBatches: batches.length,
      totalEligibleStudents,
      totalProcessedStudents,
      totalRemainingStudents:
        totalEligibleStudents - totalProcessedStudents,
      batches,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Retrieve a completed batch with its applied outcomes.
async function getCompletionBatchDetails(completionBatchId) {
  const [rows] = await pool.execute(
    `SELECT
        scb.completion_batch_id,
        scb.group_id,
        scb.semester_number,
        scb.status AS batch_status,
        scb.initiated_at,
        spd.decision_id,
        spd.intake_student_id,
        s.usn,
        s.full_name,
        spd.applied_outcome,
        spd.decision_status,
        spd.proctor_remarks
     FROM semester_completion_batches scb
     INNER JOIN semester_progression_decisions spd
       ON spd.completion_batch_id = scb.completion_batch_id
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spd.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     WHERE scb.completion_batch_id = ?
     ORDER BY s.usn`,
    [completionBatchId]
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    completionBatchId: rows[0].completion_batch_id,
    groupId: rows[0].group_id,
    semesterNumber: rows[0].semester_number,
    status: rows[0].batch_status,
    initiatedAt: rows[0].initiated_at,
    students: rows.map((row) => ({
      decisionId: row.decision_id,
      intakeStudentId: row.intake_student_id,
      usn: row.usn,
      fullName: row.full_name,
      appliedOutcome: row.applied_outcome,
      decisionStatus: row.decision_status,
      proctorRemarks: row.proctor_remarks,
    })),
  };
}

module.exports = {
  VALID_OUTCOMES,
  getEligibleGroupStudents,
  createSemesterCompletionBatch,
  createSemesterCompletionBatches,
  getCompletionBatchDetails,
};