// Authorize users based on their assigned roles.
function authorizeRoles(...allowedRoles) {
  return function (req, res, next) {
    // Ensure the user has been authenticated first.
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Check whether the user's role is permitted.
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    // Allow authorized users to continue.
    return next();
  };
}

module.exports = {
  authorizeRoles,
};
