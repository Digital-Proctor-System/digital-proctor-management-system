const {
  getActiveProctors,
} = require("../services/adminProctor/adminProctorService");

// Retrieve all active Proctors and their current allocations.
async function getActiveProctorsController(req, res) {
  try {
    const result = await getActiveProctors();

    return res.status(200).json({
      success: true,
      proctors: result,
    });
  } catch (error) {
    console.error("Get active Proctors error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve Proctors.",
    });
  }
}

module.exports = {
  getActiveProctorsController,
};