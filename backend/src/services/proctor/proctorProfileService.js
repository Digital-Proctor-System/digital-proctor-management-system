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

module.exports = {
  completeProctorProfile,
  getProctorIdByUserId,
};
