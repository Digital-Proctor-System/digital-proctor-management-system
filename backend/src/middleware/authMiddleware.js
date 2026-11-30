const { verifyAccessToken } = require("../services/auth/tokenService");

// Authenticate incoming requests using the JWT stored in the cookie.
function authenticateToken(req, res, next) {
  const token = req.cookies.accessToken;

  // Reject requests without an authentication token.
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in.",
    });
  }

  let decoded;

  try {
    // Verify the JWT and extract its payload.
    decoded = verifyAccessToken(token);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token. Please log in again.",
    });
  }

  // Validate the required JWT payload fields.
  if (
    !Number.isInteger(decoded.userId) ||
    decoded.userId <= 0 ||
    !["admin", "proctor", "student"].includes(decoded.role)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid authentication token. Please log in again.",
    });
  }

  // Attach authenticated user information to the request.
  req.user = {
    userId: decoded.userId,
    role: decoded.role,
  };

  // Allow the request to continue.
  return next();
}

module.exports = {
  authenticateToken,
};