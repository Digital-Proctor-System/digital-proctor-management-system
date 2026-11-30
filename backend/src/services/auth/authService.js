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

module.exports = {
  findUserByUsername,
  findUserById,
  verifyPassword,
  authenticateUser,
};
