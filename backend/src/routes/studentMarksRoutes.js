const express = require("express");
const router = express.Router();

const {
  getMySemesterMarks,
} = require("../controllers/studentMarksController");

// Student views marks for a selected semester.
router.get(
  "/semesters/:semesterNumber",
  getMySemesterMarks
);

module.exports = router;
