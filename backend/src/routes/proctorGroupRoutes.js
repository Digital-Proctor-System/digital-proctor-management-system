const express = require("express");

const {
  getMyGroups,
  getMyGroupStudents,
} = require("../controllers/proctorProfileController");

const router = express.Router();

// Retrieve active groups assigned to the logged-in Proctor.
router.get("/", getMyGroups);

// Retrieve active students in a group assigned to the logged-in Proctor.
router.get("/:groupId/students", getMyGroupStudents);

module.exports = router;
