const {
  getAdminProfile,
  updateAdminProfile,
} = require("../services/adminProfile/adminProfileService");

// Retrieve the logged-in Admin's profile.
async function getAdminProfileController(req, res) {
  try {
    const result = await getAdminProfile(req.user.userId);

    return res.status(200).json({
      success: true,
      profile: result,
    });
  } catch (error) {
    console.error("Get Admin profile error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to retrieve Admin profile.",
    });
  }
}

// Update the logged-in Admin's profile.
async function updateAdminProfileController(req, res) {
  try {
    const result = await updateAdminProfile(
      req.user.userId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Admin profile updated successfully.",
      profile: result,
    });
  } catch (error) {
    console.error("Update Admin profile error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to update Admin profile.",
    });
  }
}

module.exports = {
  getAdminProfileController,
  updateAdminProfileController,
};