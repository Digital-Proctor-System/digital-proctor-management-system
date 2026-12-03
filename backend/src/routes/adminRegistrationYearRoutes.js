const express = require("express");

const {
  getRegistrationYearsController,
  getRegistrationYearDeletionPreviewController,
  deleteRegistrationYearController,
} = require("../controllers/adminRegistrationYearController");

const router = express.Router();

// List registered academic years.
router.get("/", getRegistrationYearsController);

// Preview all records affected by deleting one academic year.
router.get(
  "/:intakeId/preview",
  getRegistrationYearDeletionPreviewController
);

// Permanently delete a registration year after confirmation.
router.delete(
  "/:intakeId",
  deleteRegistrationYearController
);

module.exports = router;