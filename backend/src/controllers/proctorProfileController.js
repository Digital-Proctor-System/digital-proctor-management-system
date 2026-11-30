const {
  completeProctorProfile,
} = require("../services/proctor/proctorProfileService");

// Complete the profile of the logged-in Proctor.
async function completeProfile(req, res) {
  try {
    const { fullName, mobileNumber, email } = req.body;

    // Full name is required.
    if (
      typeof fullName !== "string" ||
      fullName.trim() === "" ||
      fullName.trim().length > 150
    ) {
      return res.status(400).json({
        status: "error",
        message: "Please provide a valid full name (maximum 150 characters).",
      });
    }

    // Validate email only when provided.
    let cleanEmail = null;

    if (email !== undefined && email !== null && email !== "") {
      if (typeof email !== "string") {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid email address.",
        });
      }

      cleanEmail = email.trim().toLowerCase();

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(cleanEmail)) {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid email address.",
        });
      }
    }

    // Validate mobile number only when provided.
    let cleanMobileNumber = null;

    if (
      mobileNumber !== undefined &&
      mobileNumber !== null &&
      mobileNumber !== ""
    ) {
      if (typeof mobileNumber !== "string") {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid mobile number.",
        });
      }

      cleanMobileNumber = mobileNumber.trim();

      const mobilePattern = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

      if (!mobilePattern.test(cleanMobileNumber)) {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid Indian mobile number.",
        });
      }
    }

    const result = await completeProctorProfile(req.user.userId, {
      fullName: fullName.trim(),
      mobileNumber: cleanMobileNumber,
      email: cleanEmail,
    });

    return res.status(201).json({
      status: "success",
      message: "Proctor profile completed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Proctor profile completion failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message:
        error.statusCode
          ? error.message
          : "Unable to complete the Proctor profile.",
    });
  }
}

module.exports = {
  completeProfile,
};
