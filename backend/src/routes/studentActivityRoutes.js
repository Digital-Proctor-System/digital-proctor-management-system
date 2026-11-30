const express = require("express");
const router = express.Router();

const {
  submitActivity,
  getMyActivityRecords,
  downloadStudentActivityAttachment,
} = require("../controllers/studentActivityController");

const uploadActivityDocument = require(
  "../middleware/activityUploadMiddleware"
);

// Student submits an activity with an optional certificate.
router.post(
  "/",
  uploadActivityDocument.single("certificate"),
  submitActivity
);

// Student views their activities.
router.get("/", getMyActivityRecords);

// Student downloads their own activity attachment.
router.get(
  "/:activityId/attachment",
  downloadStudentActivityAttachment
);

module.exports = router;