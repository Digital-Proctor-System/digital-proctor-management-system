const {
  completeProctorProfile,
  updateProctorProfile,
  getProctorProfile,
  getAssignedGroupsForProctor,
  getAssignedGroupStudents,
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

// Update the profile of the logged-in Proctor.
async function updateProfile(req, res) {
  try {
    const { fullName, mobileNumber, email } = req.body;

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

    // Email is optional. An empty value clears the existing email.
    let cleanEmail = null;

    if (email !== undefined && email !== null && email !== "") {
      if (typeof email !== "string") {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid email address.",
        });
      }

      cleanEmail = email.trim().toLowerCase();

      if (cleanEmail) {
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanEmail)) {
          return res.status(400).json({
            status: "error",
            message: "Please provide a valid email address.",
          });
        }
      }
    }

    // Mobile number is optional. An empty value clears the existing number.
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

      if (cleanMobileNumber) {
        const mobilePattern = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

        if (!mobilePattern.test(cleanMobileNumber)) {
          return res.status(400).json({
            status: "error",
            message: "Please provide a valid Indian mobile number.",
          });
        }
      } else {
        cleanMobileNumber = null;
      }
    }

    const result = await updateProctorProfile(req.user.userId, {
      fullName: fullName.trim(),
      mobileNumber: cleanMobileNumber,
      email: cleanEmail,
    });

    return res.status(200).json({
      status: "success",
      message: "Proctor profile updated successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Proctor profile update failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message: error.statusCode
        ? error.message
        : "Unable to update the Proctor profile.",
    });
  }
}

// Retrieve the authenticated Proctor's profile and completion status.
async function getProfile(req, res) {
  try {
    const profile = await getProctorProfile(req.user.userId);

    if (!profile) {
      return res.status(404).json({
        status: "error",
        message: "Proctor account not found.",
      });
    }

    return res.status(200).json({
      status: "success",
      message: profile.profileCompleted
        ? "Proctor profile retrieved successfully."
        : "Proctor profile is incomplete.",
      data: profile,
    });
  } catch (error) {
    console.error("Get Proctor profile failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message: error.statusCode
        ? error.message
        : "Unable to retrieve the Proctor profile.",
    });
  }
}

// Retrieve active groups assigned to the authenticated Proctor.
async function getMyGroups(req, res) {
  try {
    const groups = await getAssignedGroupsForProctor(req.user.userId);

    return res.status(200).json({
      status: "success",
      message:
        groups.length > 0
          ? "Assigned Proctor groups retrieved successfully."
          : "No assigned Proctor groups found.",
      data: {
        totalGroups: groups.length,
        groups,
      },
    });
  } catch (error) {
    console.error("Get Proctor groups failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message: error.statusCode
        ? error.message
        : "Unable to retrieve assigned Proctor groups.",
    });
  }
}

// Retrieve active students in an assigned group of the authenticated Proctor.
async function getMyGroupStudents(req, res) {
  try {
    const rawGroupId = req.params.groupId;

    if (!/^\d+$/.test(String(rawGroupId))) {
      return res.status(400).json({
        status: "error",
        message: "Invalid group ID.",
      });
    }

    const groupId = Number(rawGroupId);

    if (!Number.isSafeInteger(groupId) || groupId <= 0) {
      return res.status(400).json({
        status: "error",
        message: "Invalid group ID.",
      });
    }

    const result = await getAssignedGroupStudents(req.user.userId, groupId);

    return res.status(200).json({
      status: "success",
      message:
        result.students.length > 0
          ? "Group students retrieved successfully."
          : "No active students found in this group.",
      data: {
        group: result.group,
        totalStudents: result.students.length,
        students: result.students,
      },
    });
  } catch (error) {
    console.error("Get Proctor group students failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message: error.statusCode
        ? error.message
        : "Unable to retrieve group students.",
    });
  }
}

module.exports = {
  completeProfile,
  updateProfile,
  getProfile,
  getMyGroups,
  getMyGroupStudents,
};