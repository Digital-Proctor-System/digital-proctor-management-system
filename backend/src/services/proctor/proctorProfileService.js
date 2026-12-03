const pool = require("../../config/database");

// Complete the profile of an authenticated Proctor.
async function completeProctorProfile(userId, profileData) {
  const { fullName, mobileNumber, email } = profileData;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Confirm that the account exists and belongs to a Proctor.
    const [users] = await connection.execute(
      `SELECT user_id, role
       FROM users
       WHERE user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!users.length || users[0].role !== "proctor") {
      const error = new Error("Proctor account not found.");
      error.statusCode = 404;
      throw error;
    }

    // Check whether the Proctor profile already exists.
    const [existingProfiles] = await connection.execute(
      `SELECT proctor_id
       FROM proctors
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (existingProfiles.length > 0) {
      const error = new Error("Your Proctor profile is already completed.");
      error.statusCode = 409;
      throw error;
    }

    // Save the email only when the Proctor provides one.
    // An email already saved from the invitation is preserved otherwise.
    if (email) {
      await connection.execute(
        `UPDATE users
         SET email = ?
         WHERE user_id = ?`,
        [email, userId]
      );
    }

    // Create the Proctor profile.
    const [result] = await connection.execute(
      `INSERT INTO proctors (
        user_id,
        full_name,
        mobile_number
      )
      VALUES (?, ?, ?)`,
      [userId, fullName, mobileNumber || null]
    );

    await connection.commit();

    return {
      proctorId: result.insertId,
      userId,
      fullName,
      mobileNumber: mobileNumber || null,
      email: email || null,
    };
  } catch (error) {
    await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      const duplicateError = new Error(
        "This email address is already associated with another account."
      );
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  } finally {
    connection.release();
  }
}

// Update the profile of an already registered Proctor.
async function updateProctorProfile(userId, profileData) {
  const fullName = String(profileData.fullName || "").trim();
  const mobileNumber =
    String(profileData.mobileNumber || "").trim() || null;
  const email =
    String(profileData.email || "").trim().toLowerCase() || null;

  if (!fullName) {
    const error = new Error("Full name is required.");
    error.statusCode = 400;
    throw error;
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Confirm that the account exists and belongs to a Proctor.
    const [users] = await connection.execute(
      `SELECT user_id, role
       FROM users
       WHERE user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!users.length || users[0].role !== "proctor") {
      const error = new Error("Proctor account not found.");
      error.statusCode = 404;
      throw error;
    }

    // Confirm that the Proctor profile has already been completed.
    const [profiles] = await connection.execute(
      `SELECT proctor_id
       FROM proctors
       WHERE user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!profiles.length) {
      const error = new Error(
        "Complete your Proctor profile before editing it."
      );
      error.statusCode = 409;
      throw error;
    }

    // Update the account email.
    // The users.email unique constraint prevents duplicate email addresses.
    await connection.execute(
      `UPDATE users
       SET email = ?
       WHERE user_id = ?`,
      [email, userId]
    );

    // Update the Proctor's personal details.
    await connection.execute(
      `UPDATE proctors
       SET full_name = ?,
           mobile_number = ?
       WHERE user_id = ?`,
      [fullName, mobileNumber, userId]
    );

    await connection.commit();

    return {
      userId,
      proctorId: profiles[0].proctor_id,
      fullName,
      mobileNumber,
      email,
    };
  } catch (error) {
    await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      const duplicateError = new Error(
        "This email address is already associated with another account."
      );
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  } finally {
    connection.release();
  }
}

// Retrieve the Proctor ID using the authenticated user's ID.
async function getProctorIdByUserId(userId) {
  const [rows] = await pool.execute(
    `SELECT proctor_id
     FROM proctors
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows[0]?.proctor_id || null;
}

// Retrieve the authenticated Proctor's profile and completion status.
async function getProctorProfile(userId) {
  const [rows] = await pool.execute(
    `SELECT
       u.user_id,
       u.username,
       u.email,
       p.proctor_id,
       p.full_name,
       p.mobile_number
     FROM users u
     LEFT JOIN proctors p
       ON p.user_id = u.user_id
     WHERE u.user_id = ?
       AND u.role = 'proctor'
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];
  const profileCompleted = Boolean(row.proctor_id);

  return {
    userId: row.user_id,
    username: row.username,
    email: row.email || null,
    proctorId: row.proctor_id || null,
    fullName: row.full_name || null,
    mobileNumber: row.mobile_number || null,
    profileCompleted,
  };
}

// Retrieve active groups assigned to the authenticated Proctor.
async function getAssignedGroupsForProctor(userId) {
  const proctorId = await getProctorIdByUserId(userId);

  if (!proctorId) {
    return [];
  }

  const [rows] = await pool.execute(
    `SELECT
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year,
       COUNT(DISTINCT CASE
          WHEN gm.membership_id IS NOT NULL
            AND ist.intake_student_id IS NOT NULL
          THEN gm.student_id
       END) AS student_count,
       GROUP_CONCAT(
         DISTINCT ssp.current_semester_number
         ORDER BY ssp.current_semester_number ASC
       ) AS current_semesters_csv
     FROM proctor_group_assignments pga
     INNER JOIN proctor_groups pg
       ON pg.group_id = pga.group_id
     INNER JOIN intakes i
       ON i.intake_id = pg.intake_id
     LEFT JOIN group_memberships gm
       ON gm.group_id = pg.group_id
       AND gm.end_date IS NULL
     LEFT JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = pg.intake_id
     LEFT JOIN student_semester_progression ssp
       ON ssp.intake_student_id = ist.intake_student_id
     WHERE pga.proctor_id = ?
       AND pga.end_date IS NULL
       AND pga.start_date <= CURRENT_DATE
     GROUP BY
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year
     ORDER BY
       i.academic_year DESC,
       pg.section ASC,
       pg.group_name ASC`,
    [proctorId]
  );

  return rows.map((row) => {
    const currentSemesters = row.current_semesters_csv
      ? String(row.current_semesters_csv)
          .split(",")
          .map((value) => Number(value))
          .filter((value) => Number.isInteger(value))
      : [];

    return {
      groupId: row.group_id,
      groupName: row.group_name,
      section: row.section,
      intakeId: row.intake_id,
      academicYear: row.academic_year,
      studentCount: Number(row.student_count),
      currentSemesters,
      currentSemester:
        currentSemesters.length === 1 ? currentSemesters[0] : null,
    };
  });
}

// Retrieve active students in a group actively assigned to the Proctor.
async function getAssignedGroupStudents(userId, groupId) {
  const proctorId = await getProctorIdByUserId(userId);

  if (!proctorId) {
    const error = new Error("Proctor profile not found.");
    error.statusCode = 404;
    throw error;
  }

  const [assignments] = await pool.execute(
    `SELECT
       pg.group_id,
       pg.group_name,
       pg.section,
       i.intake_id,
       i.academic_year
     FROM proctor_group_assignments pga
     INNER JOIN proctor_groups pg
       ON pg.group_id = pga.group_id
     INNER JOIN intakes i
       ON i.intake_id = pg.intake_id
     WHERE pga.proctor_id = ?
       AND pga.group_id = ?
       AND pga.end_date IS NULL
       AND pga.start_date <= CURRENT_DATE
     LIMIT 1`,
    [proctorId, groupId]
  );

  if (assignments.length === 0) {
    const error = new Error("You are not assigned to this Proctor group.");
    error.statusCode = 403;
    throw error;
  }

  const groupRow = assignments[0];

  const [students] = await pool.execute(
    `SELECT
       s.student_id,
       ist.intake_student_id,
       s.usn,
       s.full_name,
       ist.section,
       i.academic_year,
       ssp.current_semester_number
     FROM group_memberships gm
     INNER JOIN proctor_groups pg
       ON pg.group_id = gm.group_id
     INNER JOIN intakes i
       ON i.intake_id = pg.intake_id
     INNER JOIN students s
       ON s.student_id = gm.student_id
     INNER JOIN intake_students ist
       ON ist.student_id = gm.student_id
       AND ist.intake_id = pg.intake_id
     LEFT JOIN student_semester_progression ssp
       ON ssp.intake_student_id = ist.intake_student_id
     WHERE gm.group_id = ?
       AND gm.end_date IS NULL
     ORDER BY s.usn ASC`,
    [groupId]
  );

  return {
    group: {
      groupId: groupRow.group_id,
      groupName: groupRow.group_name,
      section: groupRow.section,
      intakeId: groupRow.intake_id,
      academicYear: groupRow.academic_year,
    },
    students: students.map((student) => ({
      studentId: student.student_id,
      intakeStudentId: student.intake_student_id,
      usn: student.usn,
      fullName: student.full_name || null,
      section: student.section,
      academicYear: student.academic_year,
      currentSemester: student.current_semester_number ?? null,
    })),
  };
}

module.exports = {
  completeProctorProfile,
  updateProctorProfile,
  getProctorIdByUserId,
  getProctorProfile,
  getAssignedGroupsForProctor,
  getAssignedGroupStudents,
};
