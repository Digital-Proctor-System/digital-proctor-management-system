const pool = require("../../config/database");

const {
  createProctorGroups,
} = require("./createProctorGroups");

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
  if (
    !academicYear ||
    !Array.isArray(allocations) ||
    allocations.length === 0
  ) {
    throw createError(
      "Academic year and section-wise Proctor selections are required."
    );
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the intake so concurrent allocation requests cannot run together.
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

    // Find the Admin's database ID.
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

    // Prevent allocating an intake more than once.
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

    // Reuse the common group-creation implementation.
    const result = await createProctorGroups({
      connection,
      intakeId: intake.intake_id,
      adminId,
      allocations,
    });

    await connection.commit();

    return {
      message:
        "Proctor groups and student allocations created successfully.",
      academicYear,
      ...result,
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

// Retrieve all current Proctor groups across finalized registration years.
async function getAdminGroupDashboardSummary() {
  const [groups] = await pool.execute(
    `SELECT
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year,
       p.proctor_id,
       p.full_name AS proctor_name,
       COUNT(DISTINCT CASE
         WHEN gm.membership_id IS NOT NULL
           AND ist.intake_student_id IS NOT NULL
         THEN gm.student_id
       END) AS student_count
     FROM proctor_groups pg
     INNER JOIN intakes i
       ON i.intake_id = pg.intake_id
       AND i.status = 'finalized'
     LEFT JOIN proctor_group_assignments pga
       ON pga.group_id = pg.group_id
       AND pga.end_date IS NULL
       AND pga.start_date <= CURRENT_DATE
     LEFT JOIN proctors p
       ON p.proctor_id = pga.proctor_id
     LEFT JOIN group_memberships gm
       ON gm.group_id = pg.group_id
       AND gm.end_date IS NULL
     LEFT JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = pg.intake_id
     GROUP BY
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year,
       p.proctor_id,
       p.full_name
     ORDER BY
       i.academic_year DESC,
       pg.section ASC,
       pg.group_name ASC`
  );

  return {
    totalGroups: groups.length,
    totalStudents: groups.reduce(
      (total, group) => total + Number(group.student_count),
      0
    ),
    groups,
  };
}

// Retrieve the details and active students of one Admin-visible Proctor group.
async function getAdminGroupDetails(groupId) {
  const [groups] = await pool.execute(
    `SELECT
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year,
       p.proctor_id,
       p.full_name AS proctor_name
     FROM proctor_groups pg
     INNER JOIN intakes i
       ON i.intake_id = pg.intake_id
       AND i.status = 'finalized'
     LEFT JOIN proctor_group_assignments pga
       ON pga.group_id = pg.group_id
       AND pga.end_date IS NULL
       AND pga.start_date <= CURRENT_DATE
     LEFT JOIN proctors p
       ON p.proctor_id = pga.proctor_id
     WHERE pg.group_id = ?
     LIMIT 1`,
    [groupId]
  );

  if (groups.length === 0) {
    throw createError("Proctor group not found.", 404);
  }

  const group = groups[0];

  const [students] = await pool.execute(
    `SELECT
       s.student_id,
       ist.intake_student_id,
       s.usn,
       s.full_name,
       ist.section
     FROM group_memberships gm
     INNER JOIN students s
       ON s.student_id = gm.student_id
     INNER JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = ?
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn ASC`,
    [group.intake_id, groupId]
  );

  return {
    group: {
      groupId: group.group_id,
      groupName: group.group_name,
      intakeId: group.intake_id,
      academicYear: group.academic_year,
      section: group.section,
      proctorId: group.proctor_id || null,
      proctorName: group.proctor_name || null,
      totalStudents: students.length,
    },
    students: students.map((student) => ({
      studentId: student.student_id,
      intakeStudentId: student.intake_student_id,
      usn: student.usn,
      fullName: student.full_name || null,
      section: student.section,
    })),
  };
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
  getAdminGroupDashboardSummary,
  getAdminGroupDetails,
};