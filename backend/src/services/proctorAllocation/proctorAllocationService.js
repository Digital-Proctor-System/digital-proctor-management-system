const pool = require("../../config/database");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeSection(value) {
  return String(value ?? "").trim().toLowerCase();
}

// Retrieve the finalized intake, its sections, and active Proctors.
async function getAllocationOptions(academicYear) {
  const connection = await pool.getConnection();

  try {
    const [intakes] = await connection.execute(
      `SELECT intake_id, academic_year, status
       FROM intakes
       WHERE academic_year = ?`,
      [academicYear]
    );

    if (intakes.length === 0) {
      throw createError(
        "No intake exists for the selected academic year.",
        404
      );
    }

    const intake = intakes[0];

    if (intake.status !== "finalized") {
      throw createError(
        "Proctor allocation is available only after the intake is finalized."
      );
    }

    const [sections] = await connection.execute(
      `SELECT DISTINCT section
       FROM intake_students
       WHERE intake_id = ?
       ORDER BY section`,
      [intake.intake_id]
    );

    const [proctors] = await connection.execute(
      `SELECT
         p.proctor_id,
         p.full_name,
         p.mobile_number
       FROM proctors p
       INNER JOIN users u ON u.user_id = p.user_id
       WHERE u.role = 'proctor'
         AND u.account_status = 'active'
       ORDER BY p.full_name`
    );

    return {
      intake: {
        intakeId: intake.intake_id,
        academicYear: intake.academic_year,
      },
      sections: sections.map((item) => item.section),
      proctors,
    };
  } finally {
    connection.release();
  }
}

// Allocate students to Proctor groups for a finalized intake.
async function allocateProctors({
  academicYear,
  allocations,
  adminUserId,
}) {
  if (!academicYear || !Array.isArray(allocations) || allocations.length === 0) {
    throw createError(
      "Academic year and section-wise Proctor selections are required."
    );
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the intake so two allocation requests cannot run together.
    const [intakes] = await connection.execute(
      `SELECT intake_id, status
       FROM intakes
       WHERE academic_year = ?
       FOR UPDATE`,
      [academicYear]
    );

    if (intakes.length === 0) {
      throw createError(
        "No intake exists for the selected academic year.",
        404
      );
    }

    const intake = intakes[0];

    if (intake.status !== "finalized") {
      throw createError(
        "Proctor allocation is available only after the intake is finalized."
      );
    }

    // Find the Admin's database ID for authorization records.
    const [admins] = await connection.execute(
      `SELECT admin_id
       FROM admins
       WHERE user_id = ?`,
      [adminUserId]
    );

    if (admins.length === 0) {
      throw createError("Admin account was not found.", 403);
    }

    const adminId = admins[0].admin_id;

    // Prevent the same intake from being allocated more than once.
    const [existingGroups] = await connection.execute(
      `SELECT group_id
       FROM proctor_groups
       WHERE intake_id = ?
       LIMIT 1`,
      [intake.intake_id]
    );

    if (existingGroups.length > 0) {
      throw createError(
        "Proctor groups have already been created for this intake."
      );
    }

    // Retrieve all students in this intake, sorted by section and USN.
    const [students] = await connection.execute(
      `SELECT
         ist.student_id,
         ist.section,
         s.usn
       FROM intake_students ist
       INNER JOIN students s ON s.student_id = ist.student_id
       WHERE ist.intake_id = ?
       ORDER BY ist.section, s.usn
       FOR UPDATE`,
      [intake.intake_id]
    );

    if (students.length === 0) {
      throw createError("No students are registered in this intake.");
    }

    // Build the sections and their students.
    const studentsBySection = new Map();

    for (const student of students) {
      const sectionKey = normalizeSection(student.section);

      if (!studentsBySection.has(sectionKey)) {
        studentsBySection.set(sectionKey, {
          section: student.section,
          students: [],
        });
      }

      studentsBySection.get(sectionKey).students.push(student);
    }

    // Validate section selections.
    const allocationsBySection = new Map();
    const selectedProctorIds = new Set();

    for (const allocation of allocations) {
      const sectionKey = normalizeSection(allocation.section);

      if (
        !sectionKey ||
        !studentsBySection.has(sectionKey) ||
        allocationsBySection.has(sectionKey)
      ) {
        throw createError(
          "Invalid or repeated section in the Proctor selections."
        );
      }

      if (
        !Array.isArray(allocation.proctorIds) ||
        allocation.proctorIds.length === 0
      ) {
        throw createError(
          `Select at least one Proctor for section ${allocation.section}.`
        );
      }

      for (const proctorId of allocation.proctorIds) {
        const id = String(proctorId);

        if (!/^\d+$/.test(id) || id === "0") {
          throw createError("Invalid Proctor selection.");
        }

        if (selectedProctorIds.has(id)) {
          throw createError(
            "A Proctor cannot be assigned to more than one section in the same registration year."
          );
        }

        selectedProctorIds.add(id);
      }

      allocationsBySection.set(sectionKey, allocation.proctorIds);
    }

    // Every section in the intake must have a Proctor selection.
    for (const [sectionKey, sectionData] of studentsBySection) {
      if (!allocationsBySection.has(sectionKey)) {
        throw createError(
          `Proctor selection is missing for section ${sectionData.section}.`
        );
      }
    }

    // Confirm that every selected Proctor has an active Proctor account.
    const proctorIds = [...selectedProctorIds];
    const placeholders = proctorIds.map(() => "?").join(", ");

    const [activeProctors] = await connection.execute(
      `SELECT p.proctor_id
       FROM proctors p
       INNER JOIN users u ON u.user_id = p.user_id
       WHERE p.proctor_id IN (${placeholders})
         AND u.role = 'proctor'
         AND u.account_status = 'active'
       FOR UPDATE`,
      proctorIds
    );

    if (activeProctors.length !== proctorIds.length) {
      throw createError(
        "One or more selected Proctors are unavailable or inactive."
      );
    }

    const createdGroups = [];

    // Create groups and distribute students section by section.
    for (const [sectionKey, sectionData] of studentsBySection) {
      const section = sectionData.section;
      const sectionStudents = sectionData.students;
      const sectionProctors = allocationsBySection.get(sectionKey);

      const baseSize = Math.floor(
        sectionStudents.length / sectionProctors.length
      );

      const remainder =
        sectionStudents.length % sectionProctors.length;

      let studentIndex = 0;

      for (let i = 0; i < sectionProctors.length; i++) {
        const groupNumber = i + 1;
        const groupName = `${section}-${groupNumber}`;

        const groupSize = baseSize + (i < remainder ? 1 : 0);

        // Create the group.
        const [groupResult] = await connection.execute(
          `INSERT INTO proctor_groups
             (intake_id, section, group_name)
           VALUES (?, ?, ?)`,
          [intake.intake_id, section, groupName]
        );

        const groupId = groupResult.insertId;
        const proctorId = sectionProctors[i];

        // Assign the selected Proctor to this group.
        await connection.execute(
          `INSERT INTO proctor_group_assignments
             (group_id, proctor_id, start_date, authorized_by_admin_id)
           VALUES (?, ?, CURRENT_DATE, ?)`,
          [groupId, proctorId, adminId]
        );

        // Add the students assigned to this group.
        for (let j = 0; j < groupSize; j++) {
          const student = sectionStudents[studentIndex++];

          await connection.execute(
            `INSERT INTO group_memberships
               (group_id, student_id, start_date, authorized_by_admin_id)
             VALUES (?, ?, CURRENT_DATE, ?)`,
            [groupId, student.student_id, adminId]
          );
        }

        createdGroups.push({
          groupId,
          groupName,
          section,
          proctorId,
          studentCount: groupSize,
        });
      }
    }

    await connection.commit();

    return {
      message: "Proctor groups and student allocations created successfully.",
      academicYear,
      totalGroups: createdGroups.length,
      totalStudents: students.length,
      groups: createdGroups,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Retrieve the groups and current Proctor assignments for an academic year.
async function getSavedAllocations(academicYear) {
  const connection = await pool.getConnection();

  try {
    const [intakes] = await connection.execute(
      `SELECT intake_id, academic_year, status
       FROM intakes
       WHERE academic_year = ?`,
      [academicYear]
    );

    if (intakes.length === 0) {
      throw createError(
        "No intake exists for the selected academic year.",
        404
      );
    }

    const intake = intakes[0];

    if (intake.status !== "finalized") {
      throw createError(
        "Allocation details are available only for finalized intakes."
      );
    }

    const [groups] = await connection.execute(
      `SELECT
         pg.group_id,
         pg.group_name,
         pg.section,
         p.proctor_id,
         p.full_name AS proctor_name,
         COUNT(gm.membership_id) AS student_count
       FROM proctor_groups pg
       LEFT JOIN proctor_group_assignments pga
         ON pga.group_id = pg.group_id
         AND pga.end_date IS NULL
       LEFT JOIN proctors p
         ON p.proctor_id = pga.proctor_id
       LEFT JOIN group_memberships gm
         ON gm.group_id = pg.group_id
         AND gm.end_date IS NULL
       WHERE pg.intake_id = ?
       GROUP BY
         pg.group_id,
         pg.group_name,
         pg.section,
         p.proctor_id,
         p.full_name
       ORDER BY pg.section, pg.group_name`,
      [intake.intake_id]
    );

    return {
      academicYear: intake.academic_year,
      totalGroups: groups.length,
      totalStudents: groups.reduce(
        (total, group) => total + Number(group.student_count),
        0
      ),
      groups,
    };
  } finally {
    connection.release();
  }
}


// Retrieve finalized registration years and their semester-wise student counts.
async function getFinalizedRegistrationYears() {
  const [rows] = await pool.execute(
    `SELECT
       i.intake_id,
       i.academic_year,
       ist_semester.current_semester_number,
       COUNT(ist_semester.intake_student_id) AS student_count
     FROM intakes i
     LEFT JOIN (
       SELECT
         ist.intake_student_id,
         ist.intake_id,
         ssp.current_semester_number
       FROM intake_students ist
       LEFT JOIN student_semester_progression ssp
         ON ssp.intake_student_id = ist.intake_student_id
     ) ist_semester
       ON ist_semester.intake_id = i.intake_id
     WHERE i.status = 'finalized'
     GROUP BY
       i.intake_id,
       i.academic_year,
       ist_semester.current_semester_number
     ORDER BY
       i.academic_year DESC,
       ist_semester.current_semester_number`
  );

  const registrationYears = new Map();

  for (const row of rows) {
    if (!registrationYears.has(row.intake_id)) {
      registrationYears.set(row.intake_id, {
        intakeId: row.intake_id,
        academicYear: row.academic_year,
        totalStudents: 0,
        semesters: [],
      });
    }

    const year = registrationYears.get(row.intake_id);
    const studentCount = Number(row.student_count);

    year.totalStudents += studentCount;

    if (row.current_semester_number !== null) {
      year.semesters.push({
        semesterNumber: row.current_semester_number,
        studentCount,
      });
    }
  }

  return Array.from(registrationYears.values()).map((year) => {
    const mostCommonSemester = [...year.semesters].sort(
      (a, b) => b.studentCount - a.studentCount
    )[0];

    return {
      ...year,
      currentSemester: mostCommonSemester?.semesterNumber ?? null,
    };
  });
}

module.exports = {
  getAllocationOptions,
  allocateProctors,
  getSavedAllocations,
  getFinalizedRegistrationYears,
};
