const {
  authenticateUser,
  findUserById,
} = require("../services/auth/authService");

const { generateAccessToken } = require("../services/auth/tokenService");

const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
};

// Login for Admin and Proctor accounts.
async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      username.trim() === "" ||
      typeof password !== "string" ||
      password.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const user = await authenticateUser(username.trim(), password);

    const token = generateAccessToken(user);

    res.cookie("accessToken", token, authCookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user,
    });
  } catch (error) {
    if (
      error.message === "Invalid username or password." ||
      error.message ===
        "Your account is not active. Contact the administrator."
    ) {
      return res.status(401).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Login failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "An internal server error occurred.",
    });
  }
}

// Retrieve the currently authenticated user's information.
async function getCurrentUser(req, res) {
  try {
    const user = await findUserById(req.user.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found. Please log in again.",
      });
    }

    if (user.account_status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User information retrieved successfully.",
      user: {
        userId: user.user_id,
        username: user.username,
        role: user.role,
        mustChangePassword: Boolean(user.must_change_password),
      },
    });
  } catch (error) {
    console.error("Get current user failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "An internal server error occurred.",
    });
  }
}

// Log out the current user.
function logout(req, res) {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
}

module.exports = {
  login,
  getCurrentUser,
  logout,
};