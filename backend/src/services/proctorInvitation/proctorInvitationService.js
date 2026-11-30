const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const pool = require("../../config/database");

// Generate a secure random invitation token.
function generateInvitationToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Store only the SHA-256 hash of the invitation token.
function hashInvitationToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Create a new Proctor invitation.
async function createProctorInvitation(adminId, invitedEmail = null) {
  const token = generateInvitationToken();
  const tokenHash = hashInvitationToken(token);

  // Invitation remains valid for 48 hours.
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  const sql = `
    INSERT INTO proctor_invitations (
      invited_email,
      token_hash,
      invited_by_admin_id,
      expires_at
    )
    VALUES (?, ?, ?, ?)
  `;

  const [result] = await pool.execute(sql, [
    invitedEmail,
    tokenHash,
    adminId,
    expiresAt,
  ]);

  return {
    invitationId: result.insertId,
    token,
    expiresAt,
  };
}

// Retrieve the email address of the Admin who created the invitation.
async function getAdminEmail(adminId) {
  const sql = `
    SELECT u.email
    FROM admins a
    JOIN users u ON a.user_id = u.user_id
    WHERE u.user_id = ?
      AND u.role = 'admin'
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [adminId]);

  if (!rows.length || !rows[0].email) {
    throw createInvitationError(
      "Admin email address was not found. Please update the Admin profile.",
      400
    );
  }

  return rows[0].email;
}

// Verify whether an invitation link is valid.
async function verifyProctorInvitation(token) {
  const tokenHash = hashInvitationToken(token);

  const sql = `
    SELECT invitation_id, status, expires_at
    FROM proctor_invitations
    WHERE token_hash = ?
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [tokenHash]);
  const invitation = rows[0];

  if (!invitation) {
    throw createInvitationError("Invalid invitation link.", 400);
  }

  if (invitation.status !== "pending") {
    throw createInvitationError(
      "This invitation has already been used or is no longer active.",
      400
    );
  }

  if (new Date(invitation.expires_at) <= new Date()) {
    await pool.execute(
      `UPDATE proctor_invitations
       SET status = 'expired'
       WHERE invitation_id = ?`,
      [invitation.invitation_id]
    );

    throw createInvitationError(
      "This invitation has expired.",
      400
    );
  }

  return {
    valid: true,
    expiresAt: invitation.expires_at,
  };
}

// Register a Proctor using a valid invitation.
async function registerProctor(token, username, password) {
  const connection = await pool.getConnection();
  let transactionCommitted = false;

  try {
    await connection.beginTransaction();

    const tokenHash = hashInvitationToken(token);

    // Lock the invitation so it cannot be accepted twice concurrently.
    const [rows] = await connection.execute(
        `SELECT invitation_id, invited_email, status, expires_at
        FROM proctor_invitations
        WHERE token_hash = ?
        LIMIT 1
        FOR UPDATE`,
        [tokenHash]
    );

    const invitation = rows[0];

    if (!invitation) {
      throw createInvitationError("Invalid invitation link.", 400);
    }

    if (invitation.status !== "pending") {
      throw createInvitationError(
        "This invitation has already been used or is no longer active.",
        400
      );
    }

    if (new Date(invitation.expires_at) <= new Date()) {
      await connection.execute(
        `UPDATE proctor_invitations
         SET status = 'expired'
         WHERE invitation_id = ?`,
        [invitation.invitation_id]
      );

      await connection.commit();
      transactionCommitted = true;

      throw createInvitationError("This invitation has expired.", 400);
    }

    // Hash the password before storing it.
    const passwordHash = await bcrypt.hash(password, 12);

    // Use the invited email if one was provided.
    // For link-only invitations, the email will remain NULL.
    const [userResult] = await connection.execute(
    `INSERT INTO users (
        username,
        email,
        password_hash,
        role,
        account_status,
        must_change_password
    )
    VALUES (?, ?, ?, 'proctor', 'active', FALSE)`,
    [username, invitation.invited_email, passwordHash]
    );

    // Mark the invitation as accepted.
    await connection.execute(
      `UPDATE proctor_invitations
       SET status = 'accepted',
           accepted_user_id = ?,
           accepted_at = NOW()
       WHERE invitation_id = ?`,
      [userResult.insertId, invitation.invitation_id]
    );

    await connection.commit();
    transactionCommitted = true;

    return {
      userId: userResult.insertId,
      username,
      role: "proctor",
    };
  } catch (error) {
    if (!transactionCommitted) {
      await connection.rollback();
    }

    // Convert duplicate username errors into a useful response.
    if (error.code === "ER_DUP_ENTRY") {
      throw createInvitationError(
        "This username or email address is already in use.",
        409
      );
    }

    throw error;
  } finally {
    connection.release();
  }
}

// Create an error with an HTTP status code.
function createInvitationError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

module.exports = {
  createProctorInvitation,
  getAdminEmail,
  verifyProctorInvitation,
  registerProctor,
};
