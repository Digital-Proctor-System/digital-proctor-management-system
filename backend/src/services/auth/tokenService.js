const jwt = require("jsonwebtoken");
const config = require("../../config/env");

// Generate a signed JWT for an authenticated user.
function generateAccessToken(user) {
  const payload = {
    userId: user.userId,
    role: user.role,
  };

  return jwt.sign(payload, config.auth.jwtSecret, {
    expiresIn: config.auth.jwtExpiresIn,
  });
}

// Verify a JWT and return its decoded payload.
function verifyAccessToken(token) {
  return jwt.verify(token, config.auth.jwtSecret);
}

module.exports = {
  generateAccessToken,
  verifyAccessToken,
};