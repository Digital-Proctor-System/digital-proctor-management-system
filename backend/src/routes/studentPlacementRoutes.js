const express = require("express");

const {
  submitPlacement,
  getMyPlacements,
  downloadStudentPlacementAttachment,
} = require("../controllers/studentPlacementController");

const uploadPlacementDocument = require(
  "../middleware/placementUploadMiddleware"
);

const router = express.Router();

// Submit a placement record with an optional offer letter.
router.post(
  "/",
  uploadPlacementDocument.single("offerLetter"),
  submitPlacement
);

// View own placement record and verification status.
router.get("/", getMyPlacements);

// Student downloads their own offer letter.
router.get(
  "/:placementRecordId/attachment",
  downloadStudentPlacementAttachment
);

module.exports = router;
