
const pool = require("../../config/database");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Retrieve the logged-in Admin's profile.
async function getAdminProfile(userId) {
  const [rows] = await pool.execute(
    `SELECT
       a.admin_id,
       a.user_id,
       a.full_name,
       a.mobile_number,
       u.username,
       u.email
     FROM admins a
     INNER JOIN users u ON u.user_id = a.user_id
     WHERE a.user_id = ?
       AND u.role = 'admin'
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    throw createError("Admin profile not found.", 404);
  }

  return {
    adminId: rows[0].admin_id,
    userId: rows[0].user_id,
    fullName: rows[0].full_name,
    mobileNumber: rows[0].mobile_number,
    username: rows[0].username,
    email: rows[0].email,
  };
}

// Update the logged-in Admin's profile.
async function updateAdminProfile(userId, data) {
  const fullName =
    typeof data.fullName === "string"
      ? data.fullName.trim()
      : "";

  const email =
    typeof data.email === "string"
      ? data.email.trim().toLowerCase()
      : "";

  if (!fullName) {
    throw createError("Full name is required.");
  }

  if (fullName.length > 150) {
    throw createError("Full name cannot exceed 150 characters.");
  }

  if (
    !email ||
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw createError("A valid email address is required.");
  }

  const mobileNumber =
    typeof data.mobileNumber === "string"
      ? data.mobileNumber.trim()
      : "";

  if (
    data.mobileNumber !== undefined &&
    data.mobileNumber !== null &&
    typeof data.mobileNumber !== "string"
  ) {
    throw createError("Please provide a valid mobile number.");
  }

  if (
    mobileNumber &&
    !/^(?:\+91[- ]?)?[6-9]\d{9}$/.test(mobileNumber)
  ) {
    throw createError("Please provide a valid Indian mobile number.");
  }

  const cleanMobileNumber = mobileNumber || null;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [admins] = await connection.execute(
      `SELECT admin_id
       FROM admins
       WHERE user_id = ?
       FOR UPDATE`,
      [userId]
    );

    if (admins.length === 0) {
      throw createError("Admin profile not found.", 404);
    }

    const [existingEmails] = await connection.execute(
      `SELECT user_id
       FROM users
       WHERE email = ?
         AND user_id <> ?
       LIMIT 1`,
      [email, userId]
    );

    if (existingEmails.length > 0) {
      throw createError(
        "This email address is already registered.",
        409
      );
    }

    await connection.execute(
      `UPDATE admins
      SET full_name = ?,
          mobile_number = ?
      WHERE user_id = ?`,
      [fullName, cleanMobileNumber, userId]
    );

    await connection.execute(
      `UPDATE users
       SET email = ?
       WHERE user_id = ?
         AND role = 'admin'`,
      [email, userId]
    );

    await connection.commit();

    return getAdminProfile(userId);
  } catch (error) {
    await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      throw createError(
        "This email address is already registered.",
        409
      );
    }

    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  getAdminProfile,
  updateAdminProfile,
};
