const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const readlineSync = require("readline-sync");
const INITIAL_ADMIN_LOCK = "digital_proctor_initial_admin_setup";

const pool = require("../config/database");
const bcrypt = require("bcryptjs");

const rl = readline.createInterface({
  input: stdin,
  output: stdout,
});

async function askQuestion(question) {
  return (await rl.question(question)).trim();
}

async function collectAdminDetails() {
  const username = await askQuestion("Enter Admin username: ");
  const email = await askQuestion("Enter Admin email: ");

  return { username, email };
}

function validateAdminDetails(username, email) {
  if (!username) {
    throw new Error("Username cannot be empty.");
  }

  if (!email) {
    throw new Error("Email cannot be empty.");
  }
}

function collectAdminPassword(prompt) {
  const password = readlineSync.question(
    prompt,
    { hideEchoBack: true }
  );

  return password;
}

function validatePassword(password, confirmPassword) {
  if (!password) {
    throw new Error("Password cannot be empty.");
  }

  if (password !== confirmPassword) {
    throw new Error("Passwords do not match.");
  }
}

async function collectInitialAdminCredentials() {
  const { username, email } = await collectAdminDetails();
  validateAdminDetails(username, email);

  rl.close();

  const password = collectAdminPassword("Enter Admin password: ");

  const confirmPassword = collectAdminPassword(
    "Confirm Admin password: "
  );

  validatePassword(password, confirmPassword);

  return {
    username,
    email,
    password,
  };
}

async function checkInitialAdminExists(connection) {
  const [rows] = await connection.execute(
    "SELECT user_id FROM users WHERE role = 'admin' LIMIT 1"
  );

  if (rows.length > 0) {
    throw new Error(
      "An Admin account already exists. Initial setup is not allowed."
    );
  }
}

async function checkCredentialsAvailable(connection, username, email) {
  const [rows] = await connection.execute(
    `SELECT username, email
     FROM users
     WHERE username = ? OR email = ?
     LIMIT 1`,
    [username, email]
  );

  if (rows.length > 0) {
    throw new Error(
      "This username or email is already registered."
    );
  }
}

async function hashPassword(password) {
  const saltRounds = 12;

  const passwordHash = await bcrypt.hash(password, saltRounds);

  return passwordHash;
}

async function createInitialAdminRecords(
  connection,
  username,
  email,
  passwordHash
) {
  // Step 1: Create the login account.
  const [userResult] = await connection.execute(
    `INSERT INTO users
      (username, email, password_hash, role, account_status, must_change_password)
     VALUES (?, ?, ?, 'admin', 'active', 0)`,
    [username, email, passwordHash]
  );

  // Retrieve the automatically generated user ID.
  const userId = userResult.insertId;

  // Step 2: Create the Admin profile.
  const [adminResult] = await connection.execute(
    `INSERT INTO admins (user_id, full_name)
     VALUES (?, NULL)`,
    [userId]
  );

  return {
    userId,
    adminId: adminResult.insertId,
  };
}

//Actual function to create the Initial admin account
async function createInitialAdmin() {
  let connection;
  let transactionStarted = false;
  let setupLockAcquired = false;

  try {
    // Step 1: Collect account credentials.
    const { username, email, password } =
      await collectInitialAdminCredentials();

    // Step 2: Hash the password.
    const passwordHash = await hashPassword(password);

    // Step 3: Acquire a database connection.
    connection = await pool.getConnection();

    // Step 4: Acquire the Initial Admin setup lock.
    const [lockRows] = await connection.execute(
    "SELECT GET_LOCK(?, 10) AS lock_acquired",
    [INITIAL_ADMIN_LOCK]
    );

    if (lockRows[0].lock_acquired !== 1) {
    throw new Error(
        "Could not acquire the Initial Admin setup lock. Try again."
    );
    }

    setupLockAcquired = true;

    // Step 5: Start the transaction.
    await connection.beginTransaction();
    transactionStarted = true;

    // Step 6: Check whether an Admin already exists.
    await checkInitialAdminExists(connection);

    // Step 7: Check username and email availability.
    await checkCredentialsAvailable(connection, username, email);

    // Step 8: Create both database records.
    const result = await createInitialAdminRecords(
      connection,
      username,
      email,
      passwordHash
    );

    // Step 9: Save the transaction.
    await connection.commit();
    transactionStarted = false;

    console.log("\nInitial Admin created successfully!");
    console.log("User ID:", result.userId);
    console.log("Admin ID:", result.adminId);
  } catch (error) {
    if (connection && transactionStarted) {
        try {
        await connection.rollback();
        } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError.message);
        }
    }

    console.error("\nInitial Admin setup failed:", error.message);
    process.exitCode = 1;
    } finally {
    if (connection && setupLockAcquired) {
        try {
        await connection.execute(
            "SELECT RELEASE_LOCK(?)",
            [INITIAL_ADMIN_LOCK]
        );
        } catch (lockError) {
        console.error(
            "Could not release setup lock:",
            lockError.message
        );
        }
    }

    if (connection) {
        connection.release();
    }

    rl.close();
    await pool.end();
    }
}

createInitialAdmin();