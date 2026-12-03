const pool = require("../../config/database");
const bcrypt = require("bcryptjs");

async function findUserByUsername(username, db = pool) {
  const sql = `
    SELECT
      user_id,
      username,
      password_hash,
      role,
      account_status,
      must_change_password
    FROM users
    WHERE username = ?
    LIMIT 1
  `;

  const [rows] = await db.execute(sql, [username]);

  return rows[0] || null;
}

async function findUserById(userId, db = pool) {
  const sql = `
    SELECT
      user_id,
      username,
      role,
      account_status,
      must_change_password
    FROM users
    WHERE user_id = ?
    LIMIT 1
  `;

  const [rows] = await db.execute(sql, [userId]);

  return rows[0] || null;
}

async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

// Authenticate an Admin or Proctor account.
async function authenticateUser(username, password) {
  const user = await findUserByUsername(username);

  if (!user) {
    throw new Error("Invalid username or password.");
  }

  const isPasswordValid = await verifyPassword(
    password,
    user.password_hash
  );

  if (!isPasswordValid) {
    throw new Error("Invalid username or password.");
  }

  if (!["admin", "proctor", "student"].includes(user.role)) {
    throw new Error("Invalid username or password.");
  }

  if (user.account_status !== "active") {
    throw new Error(
      "Your account is not active. Contact the administrator."
    );
  }

  return {
    userId: user.user_id,
    username: user.username,
    role: user.role,
    mustChangePassword: Boolean(user.must_change_password),
  };
}

// Change the password of the authenticated user.
async function changePassword(userId, currentPassword, newPassword) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT
         user_id,
         password_hash,
         role,
         account_status
       FROM users
       WHERE user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!rows.length) {
      const error = new Error("User account not found.");
      error.statusCode = 404;
      throw error;
    }

    const user = rows[0];

    if (!["admin", "proctor", "student"].includes(user.role)) {
      const error = new Error("Invalid user account.");
      error.statusCode = 403;
      throw error;
    }

    if (user.account_status !== "active") {
      const error = new Error("Your account is not active.");
      error.statusCode = 403;
      throw error;
    }

    const isCurrentPasswordValid = await verifyPassword(
      currentPassword,
      user.password_hash
    );

    if (!isCurrentPasswordValid) {
      const error = new Error("Current password is incorrect.");
      error.statusCode = 401;
      throw error;
    }

    const isSamePassword = await verifyPassword(
      newPassword,
      user.password_hash
    );

    if (isSamePassword) {
      const error = new Error(
        "New password must be different from your current password."
      );
      error.statusCode = 400;
      throw error;
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await connection.execute(
      `UPDATE users
       SET password_hash = ?,
           must_change_password = FALSE
       WHERE user_id = ?`,
      [newPasswordHash, userId]
    );

    await connection.commit();

    return {
      message: "Password changed successfully.",
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  findUserByUsername,
  findUserById,
  verifyPassword,
  authenticateUser,
  changePassword,
};
