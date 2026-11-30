const express = require("express");

const {
  getMyAcademicDetails,
} = require("../controllers/studentAcademicDetailsController");

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("student"));

router.get("/me", getMyAcademicDetails);

module.exports = router;
