const pool = require("../../config/database");

// Fields belonging to the main placement record.
const PLACEMENT_FIELDS = [
  ["companyName", "company_name"],
  ["jobRole", "job_role"],
  ["placementDate", "placement_date"],
  ["bitTrainingUndertaking", "bit_training_undertaking"],
  ["trainingName", "training_name"],
  ["technicalSkills", "technical_skills"],
  ["softSkills", "soft_skills"],
  ["academicSubjectExpertise", "academic_subject_expertise"],
  ["specializedTrainingCertification", "specialized_training_certification"],
  ["attendedCampusInterview", "attended_campus_interview"],
  ["companyCategory", "company_category"],
  ["dreamCompanyOfferDetails", "dream_company_offer_details"],
  ["initialSalaryPackage", "initial_salary_package"],
  ["governmentExamDetails", "government_exam_details"],
  ["candidateComments", "candidate_comments"],
  ["placementOfficerComments", "placement_officer_comments"],
];

function getPlacementValues(placementData) {
  return PLACEMENT_FIELDS.map(([property]) => {
    const value = placementData[property];

    return value === "" || value === undefined ? null : value;
  });
}

// Save or update the placement record of a student.
async function createPlacementRecord(userId, placementData) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [studentRows] = await connection.execute(
      `SELECT ist.intake_student_id
       FROM students s
       INNER JOIN intake_students ist
         ON ist.student_id = s.student_id
       WHERE s.user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (studentRows.length === 0) {
      throw new Error("Student record not found.");
    }

    const intakeStudentId = studentRows[0].intake_student_id;

    const [existingRows] = await connection.execute(
      `SELECT placement_record_id, verification_status
       FROM student_placement_records
       WHERE intake_student_id = ?
       LIMIT 1`,
      [intakeStudentId]
    );

    let placementRecordId;

    const values = getPlacementValues(placementData);

    if (existingRows.length === 0) {
      const columns = PLACEMENT_FIELDS.map(([, column]) => column);

      const [result] = await connection.execute(
        `INSERT INTO student_placement_records (
           intake_student_id,
           ${columns.join(", ")},
           offer_letter_path
         )
         VALUES (
           ?,
           ${columns.map(() => "?").join(", ")},
           ?
         )`,
        [
          intakeStudentId,
          ...values,
          placementData.offerLetterPath || null,
        ]
      );

      placementRecordId = result.insertId;
    } else {
      const existingRecord = existingRows[0];

      if (existingRecord.verification_status !== "pending") {
        throw new Error(
          "Placement record cannot be edited after Proctor review."
        );
      }

      placementRecordId = existingRecord.placement_record_id;

      const updates = PLACEMENT_FIELDS.map(
        ([, column]) => `${column} = ?`
      );

      const updateValues = [...values];

      // Preserve the existing offer letter if no new file is uploaded.
      if (placementData.offerLetterPath) {
        updates.push("offer_letter_path = ?");
        updateValues.push(placementData.offerLetterPath);
      }

      await connection.execute(
        `UPDATE student_placement_records
         SET ${updates.join(", ")}
         WHERE placement_record_id = ?
           AND verification_status = 'pending'`,
        [...updateValues, placementRecordId]
      );
    }

    // Replace activity entries only when the activities field is supplied.
    if (Array.isArray(placementData.activities)) {
      await connection.execute(
        `DELETE FROM student_placement_activities
         WHERE placement_record_id = ?`,
        [placementRecordId]
      );

      for (const activity of placementData.activities) {
        if (!activity.activity || !activity.activity.trim()) {
          throw new Error("Each activity must have an activity name.");
        }

        await connection.execute(
          `INSERT INTO student_placement_activities (
             placement_record_id,
             activity,
             training,
             activity_date,
             organization_name,
             location
           )
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            placementRecordId,
            activity.activity.trim(),
            activity.training || null,
            activity.activityDate || null,
            activity.organizationName || null,
            activity.location || null,
          ]
        );
      }
    }

    await connection.commit();

    return {
      placementRecordId,
      intakeStudentId,
      message: "Placement record saved successfully.",
      verificationStatus: "pending",
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Retrieve activities linked to a placement record.
async function getPlacementActivities(placementRecordId) {
  const [rows] = await pool.execute(
    `SELECT
       placement_activity_id,
       activity,
       training,
       activity_date,
       organization_name,
       location
     FROM student_placement_activities
     WHERE placement_record_id = ?
     ORDER BY placement_activity_id ASC`,
    [placementRecordId]
  );

  return rows;
}

// Retrieve the placement record belonging to the logged-in student.
async function getMyPlacementRecords(userId) {
  const [rows] = await pool.execute(
    `SELECT
       spr.* 
     FROM student_placement_records spr
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spr.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     WHERE s.user_id = ?
     ORDER BY spr.created_at DESC`,
    [userId]
  );

  for (const row of rows) {
    row.activities = await getPlacementActivities(
      row.placement_record_id
    );
  }

  return rows;
}

// Retrieve placement records of students assigned to the Proctor.
async function getGroupPlacementRecords(proctorId, groupId) {
  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE proctor_id = ?
       AND group_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [proctorId, groupId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this group.");
  }

  const [rows] = await pool.execute(
    `SELECT
       spr.*,
       s.usn,
       s.full_name
     FROM student_placement_records spr
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spr.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY spr.created_at DESC`,
    [groupId]
  );

  for (const row of rows) {
    row.activities = await getPlacementActivities(
      row.placement_record_id
    );
  }

  return rows;
}

// Verify or reject a student's placement record.
async function reviewPlacementRecord({
  placementRecordId,
  proctorId,
  groupId,
  verificationStatus,
  proctorFeedback,
}) {
  if (!["verified", "rejected"].includes(verificationStatus)) {
    throw new Error("Invalid placement verification status.");
  }

  const [assignmentRows] = await pool.execute(
    `SELECT assignment_id
     FROM proctor_group_assignments
     WHERE proctor_id = ?
       AND group_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [proctorId, groupId]
  );

  if (assignmentRows.length === 0) {
    throw new Error("You are not assigned to this group.");
  }

  const [result] = await pool.execute(
    `UPDATE student_placement_records spr
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spr.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     SET
       spr.verification_status = ?,
       spr.proctor_feedback = ?,
       spr.verified_by_proctor_id = ?,
       spr.verified_at = CURRENT_TIMESTAMP
     WHERE spr.placement_record_id = ?
       AND gm.group_id = ?
       AND gm.end_date IS NULL
       AND spr.verification_status = 'pending'`,
    [
      verificationStatus,
      proctorFeedback || null,
      proctorId,
      placementRecordId,
      groupId,
    ]
  );

  if (result.affectedRows === 0) {
    throw new Error(
      "Placement record not found, not assigned to your group, or already reviewed."
    );
  }

  return {
    placementRecordId,
    verificationStatus,
    proctorFeedback: proctorFeedback || null,
  };
}

// Student downloads their own placement offer letter.
async function getStudentPlacementAttachment(userId, placementRecordId) {
  const [rows] = await pool.execute(
    `SELECT spr.offer_letter_path
     FROM student_placement_records spr
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spr.intake_student_id
     INNER JOIN students s
       ON s.student_id = ist.student_id
     WHERE spr.placement_record_id = ?
       AND s.user_id = ?
       AND spr.offer_letter_path IS NOT NULL
     LIMIT 1`,
    [placementRecordId, userId]
  );

  return rows[0] || null;
}

// Proctor downloads an offer letter belonging to an allocated student.
async function getGroupPlacementAttachment(
  proctorId,
  groupId,
  placementRecordId
) {
  const [rows] = await pool.execute(
    `SELECT spr.offer_letter_path
     FROM student_placement_records spr
     INNER JOIN intake_students ist
       ON ist.intake_student_id = spr.intake_student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
     INNER JOIN proctor_group_assignments pga
       ON pga.group_id = gm.group_id
     WHERE spr.placement_record_id = ?
       AND gm.group_id = ?
       AND gm.end_date IS NULL
       AND pga.proctor_id = ?
       AND pga.end_date IS NULL
       AND spr.offer_letter_path IS NOT NULL
     LIMIT 1`,
    [placementRecordId, groupId, proctorId]
  );

  return rows[0] || null;
}

module.exports = {
  createPlacementRecord,
  getMyPlacementRecords,
  getGroupPlacementRecords,
  reviewPlacementRecord,
  getStudentPlacementAttachment,
  getGroupPlacementAttachment,
};
