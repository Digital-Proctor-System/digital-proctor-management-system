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
  getAdminGroupDashboardSummaryController,
  getAdminGroupDetailsController,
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

// Retrieve all current Proctor groups across finalized registration years.
router.get(
  "/groups",
  authenticateToken,
  authorizeRoles("admin"),
  getAdminGroupDashboardSummaryController
);

// Retrieve details and students of one Proctor group.
router.get(
  "/groups/:groupId",
  authenticateToken,
  authorizeRoles("admin"),
  getAdminGroupDetailsController
);

module.exports = router;
