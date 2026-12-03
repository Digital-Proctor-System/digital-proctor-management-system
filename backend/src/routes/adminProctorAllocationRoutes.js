const express = require("express");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/authorizeRoles");

const {
  getAllocationOptionsController,
  allocateProctorsController,
  getSavedAllocationsController,
  getFinalizedRegistrationYearsController,
} = require("../controllers/proctorAllocationController");

const router = express.Router();

// Retrieve all finalized registration years.
router.get(
  "/registration-years",
  authenticateToken,
  authorizeRoles("admin"),
  getFinalizedRegistrationYearsController
);

// Retrieve allocation options for a finalized academic year.
router.get(
  "/options",
  authenticateToken,
  authorizeRoles("admin"),
  getAllocationOptionsController
);

// Create Proctor groups and allocate students.
router.post(
  "/allocate",
  authenticateToken,
  authorizeRoles("admin"),
  allocateProctorsController
);

// Retrieve saved Proctor groups and their current assignments.
router.get(
  "/saved",
  authenticateToken,
  authorizeRoles("admin"),
  getSavedAllocationsController
);

module.exports = router;
