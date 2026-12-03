
const pool = require("../../config/database");

// Retrieve active Proctors and their current registration-year allocations.
async function getActiveProctors() {
  const [rows] = await pool.execute(
    `SELECT
       p.proctor_id,
       p.full_name,
       i.academic_year,
       pg.section,
       pg.group_name
     FROM proctors p
     INNER JOIN users u
       ON u.user_id = p.user_id
       AND u.role = 'proctor'
       AND u.account_status = 'active'
     LEFT JOIN proctor_group_assignments pga
       ON pga.proctor_id = p.proctor_id
       AND pga.end_date IS NULL
     LEFT JOIN proctor_groups pg
       ON pg.group_id = pga.group_id
     LEFT JOIN intakes i
       ON i.intake_id = pg.intake_id
       AND i.status = 'finalized'
     ORDER BY
       p.full_name,
       i.academic_year DESC,
       pg.section,
       pg.group_name`
  );

  const proctors = new Map();

  for (const row of rows) {
    if (!proctors.has(row.proctor_id)) {
      proctors.set(row.proctor_id, {
        proctorId: row.proctor_id,
        fullName: row.full_name,
        allocations: [],
      });
    }

    if (row.academic_year !== null) {
      proctors.get(row.proctor_id).allocations.push({
        academicYear: row.academic_year,
        section: row.section,
        groupName: row.group_name,
      });
    }
  }

  return Array.from(proctors.values());
}

module.exports = {
  getActiveProctors,
};
