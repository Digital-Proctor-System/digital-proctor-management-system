const {
  verifyProctorInvitation,
  registerProctor,
} = require("../services/proctorInvitation/proctorInvitationService");

// Verify an invitation before showing the registration form.
async function verifyInvitation(req, res) {
  try {
    const { token } = req.query;

    if (typeof token !== "string" || token.trim() === "") {
      return res.status(400).json({
        status: "error",
        message: "Invitation token is required.",
      });
    }

    const result = await verifyProctorInvitation(token);

    return res.status(200).json({
      status: "success",
      message: "Invitation is valid.",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: "error",
      message:
        error.statusCode
          ? error.message
          : "Unable to verify the invitation.",
    });
  }
}

// Register a new Proctor using an invitation.
async function register(req, res) {
  try {
    const { token, username, password } = req.body;

    if (
      typeof token !== "string" ||
      token.trim() === "" ||
      typeof username !== "string" ||
      username.trim() === "" ||
      typeof password !== "string" ||
      password.length === 0
    ) {
      return res.status(400).json({
        status: "error",
        message: "Invitation token, username and password are required.",
      });
    }

    const cleanUsername = username.trim();

    if (cleanUsername.length < 3 || cleanUsername.length > 50) {
      return res.status(400).json({
        status: "error",
        message: "Username must be between 3 and 50 characters.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: "error",
        message: "Password must contain at least 8 characters.",
      });
    }

    const user = await registerProctor(
      token,
      cleanUsername,
      password
    );

    return res.status(201).json({
      status: "success",
      message: "Proctor account created successfully. You can now log in.",
      data: user,
    });
  } catch (error) {
    console.error("Proctor registration failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message:
        error.statusCode
          ? error.message
          : "Unable to create the Proctor account.",
    });
  }
}

module.exports = {
  verifyInvitation,
  register,
};
