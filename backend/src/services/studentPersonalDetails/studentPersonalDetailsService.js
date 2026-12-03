const pool = require("../../config/database");

// Maps frontend field names to database column names.
const FIELD_MAP = {
  fatherName: "father_name",
  motherName: "mother_name",
  guardianName: "guardian_name",
  fatherOccupation: "father_occupation",
  motherOccupation: "mother_occupation",
  guardianOccupation: "guardian_occupation",

  admissionQuota: "admission_quota",
  admissionRank: "admission_rank",
  admissionType: "admission_type",
  admissionNumber: "admission_number",

  permanentAddress: "permanent_address",
  currentAddress: "current_address",
  hostelDetails: "hostel_details",
  parentsOfficialAddress: "parents_official_address",
  guardianOfficialAddress: "guardian_official_address",

  subjectsOfInterest: "subjects_of_interest",
  subjectsKnown: "subjects_known",
  difficultSubjects: "difficult_subjects",
  technologiesKnown: "technologies_known",
  ambitions: "ambitions",
  goals: "goals",
  goalPlans: "goal_plans",
  strengths: "strengths",
  weaknesses: "weaknesses",
  languages: "languages",
  roleModel: "role_model",
  otherInterests: "other_interests",
  hobbies: "hobbies",

  bloodGroup: "blood_group",
  allergiesDiseases: "allergies_diseases",
  medicines: "medicines",
  emergencyContactName: "emergency_contact_name",
  emergencyContactRelationship: "emergency_contact_relationship",
  emergencyContactMobile: "emergency_contact_mobile",

  aboutCandidate: "about_candidate",
  additionalInformation: "additional_information",
  photoPath: "photo_path",
};

// Convert database column names into frontend-friendly names.
function formatPersonalDetails(row) {
  if (!row) return null;

  const formatted = {
    personalDetailsId: row.personal_details_id,
    studentId: row.student_id,
  };

  for (const [field, column] of Object.entries(FIELD_MAP)) {
    formatted[field] = row[column];
  }

  formatted.createdAt = row.created_at;
  formatted.updatedAt = row.updated_at;

  return formatted;
}

// Fetch personal details for a student.
async function getStudentPersonalDetails(studentId) {
  const [rows] = await pool.execute(
    `SELECT *
     FROM student_personal_details
     WHERE student_id = ?
     LIMIT 1`,
    [studentId]
  );

  return formatPersonalDetails(rows[0] || null);
}

// Create or update personal details.
async function saveStudentPersonalDetails(studentId, details) {
  const fields = [];
  const values = [];

  for (const [field, column] of Object.entries(FIELD_MAP)) {
    if (!Object.prototype.hasOwnProperty.call(details, field)) {
      continue;
    }

    let value = details[field];

    if (field === "languages" && value !== null) {
      value = JSON.stringify(value);
    }

    fields.push(column);
    values.push(value);
  }

  const columns = ["student_id", ...fields];
  const placeholders = columns.map(() => "?").join(", ");
  const insertValues = [studentId, ...values];

  const updateClause = fields.length
    ? fields
        .map((column) => `${column} = VALUES(${column})`)
        .join(", ")
    : "student_id = VALUES(student_id)";

  const query = `
    INSERT INTO student_personal_details
      (${columns.join(", ")})
    VALUES (${placeholders})
    ON DUPLICATE KEY UPDATE ${updateClause}
  `;

  await pool.execute(query, insertValues);

  return getStudentPersonalDetails(studentId);
}

async function getStudentIdByUserId(userId) {
  const [rows] = await pool.execute(
    `SELECT student_id
     FROM students
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows[0]?.student_id || null;
}

// Retrieve official college and registration details for a Student.
async function getStudentOfficialDetails(studentId) {
  const [rows] = await pool.execute(
    `SELECT
       s.student_id,
       s.usn,
       s.full_name,
       s.date_of_birth,
       s.gender,
       s.student_mobile,
       u.email AS student_email,
       s.parent_mobile,
       s.parent_email,
       ist.section,
       i.academic_year,
       ssp.current_semester_number,
       ist.intake_student_id

     FROM students s

     INNER JOIN users u
       ON u.user_id = s.user_id

     LEFT JOIN intake_students ist
       ON ist.intake_student_id = (
         SELECT active_ist.intake_student_id
         FROM intake_students active_ist
         INNER JOIN group_memberships gm
           ON gm.student_id = active_ist.student_id
           AND gm.end_date IS NULL
         INNER JOIN proctor_groups pg
           ON pg.group_id = gm.group_id
           AND pg.intake_id = active_ist.intake_id
           AND pg.section = active_ist.section
         WHERE active_ist.student_id = s.student_id
         ORDER BY gm.start_date DESC, gm.group_id DESC
         LIMIT 1
       )

     LEFT JOIN intakes i
       ON i.intake_id = ist.intake_id

     LEFT JOIN student_semester_progression ssp
       ON ssp.intake_student_id = ist.intake_student_id

     WHERE s.student_id = ?
     LIMIT 1`,
    [studentId]
  );

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];

  return {
    studentId: row.student_id,
    usn: row.usn,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    gender: row.gender,
    studentMobile: row.student_mobile,
    studentEmail: row.student_email,
    parentMobile: row.parent_mobile,
    parentEmail: row.parent_email,
    section: row.section,
    academicYear: row.academic_year,
    currentSemester: row.current_semester_number,
    intakeStudentId: row.intake_student_id,
  };
}

// Fetch personal details only if the student
// belongs to the logged-in Proctor's active group.
async function getAllocatedStudentPersonalDetails(userId, studentId) {
  const [rows] = await pool.execute(
    `SELECT spd.*, s.student_id
     FROM proctors p
     INNER JOIN proctor_group_assignments pga
       ON pga.proctor_id = p.proctor_id
       AND pga.end_date IS NULL
       AND pga.start_date <= CURRENT_DATE
     INNER JOIN proctor_groups pg
       ON pg.group_id = pga.group_id
     INNER JOIN group_memberships gm
       ON gm.group_id = pg.group_id
       AND gm.end_date IS NULL
       AND gm.start_date <= CURRENT_DATE
     INNER JOIN students s
       ON s.student_id = gm.student_id
     LEFT JOIN student_personal_details spd
       ON spd.student_id = s.student_id
     WHERE p.user_id = ?
       AND s.student_id = ?
     LIMIT 1`,
    [userId, studentId]
  );

  return formatPersonalDetails(rows[0] || null);
}

module.exports = {
  getStudentPersonalDetails,
  saveStudentPersonalDetails,
  getStudentIdByUserId,
  getStudentOfficialDetails,
  getAllocatedStudentPersonalDetails,
};