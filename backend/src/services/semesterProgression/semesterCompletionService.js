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
  if (semesterNumber < 3 || semesterNumber > 8) {
    throw new Error("Invalid semester number.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Ensure progression records exist for active group members.
    await connection.execute(
      `INSERT IGNORE INTO student_semester_progression
        (intake_student_id, current_semester_number)
       SELECT gm.intake_student_id, 3
       FROM group_memberships gm
       INNER JOIN proctor_group_assignments pga
         ON pga.group_id = gm.group_id
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL
         AND pga.proctor_id = ?
         AND pga.end_date IS NULL`,
      [groupId, proctorId]
    );

    // Verify that this Proctor currently owns the group.
    const [assignments] = await connection.execute(
      `SELECT assignment_id
       FROM proctor_group_assignments
       WHERE group_id = ?
         AND proctor_id = ?
         AND end_date IS NULL`,
      [groupId, proctorId]
    );

    if (assignments.length === 0) {
      throw new Error("You are not assigned to this group.");
    }

    const [students] = await connection.execute(
      `SELECT
          gm.intake_student_id,
          s.student_id,
          s.usn,
          s.full_name,
          isp.current_semester_number
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON ist.intake_student_id = gm.intake_student_id
       INNER JOIN students s
         ON s.student_id = ist.student_id
       INNER JOIN student_semester_progression isp
         ON isp.intake_student_id = gm.intake_student_id
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL
         AND isp.current_semester_number = ?
       ORDER BY s.usn`,
      [groupId, semesterNumber]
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

// Create a completion batch and immediately apply every student's outcome.
async function createSemesterCompletionBatch({
  groupId,
  semesterNumber,
  proctorId,
  decisions,
}) {
  if (semesterNumber < 3 || semesterNumber > 8) {
    throw new Error("Invalid semester number.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Verify the Proctor's active group assignment.
    const [assignments] = await connection.execute(
      `SELECT assignment_id
       FROM proctor_group_assignments
       WHERE group_id = ?
         AND proctor_id = ?
         AND end_date IS NULL
       FOR UPDATE`,
      [groupId, proctorId]
    );

    if (assignments.length === 0) {
      throw new Error("You are not assigned to this group.");
    }

    // Get and lock all students currently eligible for this semester.
    const [eligibleStudents] = await connection.execute(
      `SELECT
          gm.intake_student_id,
          isp.current_semester_number
       FROM group_memberships gm
       INNER JOIN student_semester_progression isp
         ON isp.intake_student_id = gm.intake_student_id
       WHERE gm.group_id = ?
         AND gm.end_date IS NULL
         AND isp.current_semester_number = ?
       FOR UPDATE`,
      [groupId, semesterNumber]
    );

    if (eligibleStudents.length === 0) {
      throw new Error(
        "No students are currently eligible for this semester."
      );
    }

    // Every eligible student must have exactly one outcome.
    if (
      !Array.isArray(decisions) ||
      decisions.length !== eligibleStudents.length
    ) {
      throw new Error(
        "An outcome is required for every eligible student."
      );
    }

    const eligibleIds = new Set(
      eligibleStudents.map((student) =>
        Number(student.intake_student_id)
      )
    );

    const submittedIds = new Set();

    for (const decision of decisions) {
      const intakeStudentId = Number(decision.intakeStudentId);

      if (
        !eligibleIds.has(intakeStudentId) ||
        submittedIds.has(intakeStudentId)
      ) {
        throw new Error(
          "The submitted student list does not match the eligible group students."
        );
      }

      if (!VALID_OUTCOMES.includes(decision.proposedOutcome)) {
        throw new Error("Invalid progression outcome.");
      }

      // Semester 8 cannot advance to a nonexistent semester 9.
      // Graduation handling will be defined separately.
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

    // Create the completed batch.
    const [batchResult] = await connection.execute(
      `INSERT INTO semester_completion_batches
        (group_id, semester_number, initiated_by_proctor_id, status)
       VALUES (?, ?, ?, 'completed')`,
      [groupId, semesterNumber, proctorId]
    );

    const completionBatchId = batchResult.insertId;

    // Save and immediately apply each student's outcome.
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
          decision.proctorRemarks || null,
        ]
      );

      if (
        outcome === "promoted" ||
        outcome === "promoted_with_backlog"
      ) {
        // Move the student to the next semester.
        await connection.execute(
          `UPDATE student_semester_progression
           SET current_semester_number = ?
           WHERE intake_student_id = ?`,
          [semesterNumber + 1, intakeStudentId]
        );
      }

      if (outcome === "repeating") {
        // Find the next repeater attempt number.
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
          attemptRows[0].next_attempt_number;

        // Create a fresh academic attempt.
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

        // The student's current semester remains unchanged.
      }
    }

    await connection.commit();

    return {
      completionBatchId,
      groupId,
      semesterNumber,
      totalStudents: decisions.length,
      status: "completed",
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
  getCompletionBatchDetails,
};