function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeSection(value) {
  return String(value ?? "").trim().toLowerCase();
}

// Create Proctor groups and distribute intake students.
// This function uses the caller's connection and does not
// start, commit, or roll back a transaction.
async function createProctorGroups({
  connection,
  intakeId,
  adminId,
  allocations,
}) {
  if (!Array.isArray(allocations) || allocations.length === 0) {
    throw createError(
      "Section-wise Proctor selections are required."
    );
  }

  // Retrieve all students in this intake.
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
    [intakeId]
  );

  if (students.length === 0) {
    throw createError("No students are registered in this intake.");
  }

  // Group students by section.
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

  // Validate the submitted Proctor selections.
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

    allocationsBySection.set(
      sectionKey,
      allocation.proctorIds
    );
  }

  // Every section must have a Proctor selection.
  for (const [sectionKey, sectionData] of studentsBySection) {
    if (!allocationsBySection.has(sectionKey)) {
      throw createError(
        `Proctor selection is missing for section ${sectionData.section}.`
      );
    }
  }

  // Verify that all selected Proctors are active.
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

      const [groupResult] = await connection.execute(
        `INSERT INTO proctor_groups
           (intake_id, section, group_name)
         VALUES (?, ?, ?)`,
        [intakeId, section, groupName]
      );

      const groupId = groupResult.insertId;
      const proctorId = sectionProctors[i];

      await connection.execute(
        `INSERT INTO proctor_group_assignments
           (group_id, proctor_id, start_date, authorized_by_admin_id)
         VALUES (?, ?, CURRENT_DATE, ?)`,
        [groupId, proctorId, adminId]
      );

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

  return {
    totalGroups: createdGroups.length,
    totalStudents: students.length,
    groups: createdGroups,
  };
}

module.exports = {
  createProctorGroups,
};
