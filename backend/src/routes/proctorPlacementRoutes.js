const express = require("express");

const {
  getGroupPlacements,
  reviewPlacement,
  downloadGroupPlacementAttachment,
} = require("../controllers/studentPlacementController");

const router = express.Router();

// View placement records of an assigned group.
router.get(
  "/groups/:groupId",
  getGroupPlacements
);

// Verify or reject a placement record.
router.patch(
  "/:placementRecordId/review",
  reviewPlacement
);

// Proctor downloads an offer letter from an assigned group.
router.get(
  "/groups/:groupId/placements/:placementRecordId/attachment",
  downloadGroupPlacementAttachment
);

module.exports = router;
