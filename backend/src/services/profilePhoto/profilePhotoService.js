const pool = require("../../config/database");

// Retrieve the saved profile-photo path for a user.
async function getProfilePhotoPath(userId) {
  const [rows] = await pool.execute(
    `SELECT profile_photo_path
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    const error = new Error("User account not found.");
    error.statusCode = 404;
    throw error;
  }

  return rows[0].profile_photo_path || null;
}

// Save a new profile-photo path and return the previous path.
async function updateProfilePhotoPath(userId, photoPath) {
  const [rows] = await pool.execute(
    `SELECT profile_photo_path
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    const error = new Error("User account not found.");
    error.statusCode = 404;
    throw error;
  }

  const previousPath = rows[0].profile_photo_path || null;

  await pool.execute(
    `UPDATE users
     SET profile_photo_path = ?
     WHERE user_id = ?`,
    [photoPath, userId]
  );

  return { previousPath };
}

module.exports = {
  getProfilePhotoPath,
  updateProfilePhotoPath,
};