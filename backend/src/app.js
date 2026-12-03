const express = require("express");
const pool = require("./config/database");
const cors = require("cors");

const uploadTestRoutes = require("./routes/uploadTestRoutes");
const excelTestRoutes = require("./routes/excelTestRoutes");
const csvTestRoutes = require("./routes/csvTestRoutes");
const adminStudentImportRoutes = require("./routes/adminStudentImportRoutes");
const authRoutes = require("./routes/authRoutes");
const cookieParser = require("cookie-parser");
const { authenticateToken } = require("./middleware/authMiddleware");
const { authorizeRoles } = require("./middleware/authorizeRoles");
const adminProctorInvitationRoutes = require("./routes/adminProctorInvitationRoutes");
const proctorRegistrationRoutes = require("./routes/proctorRegistrationRoutes");
const proctorProfileRoutes = require("./routes/proctorProfileRoutes");
const proctorGroupRoutes = require("./routes/proctorGroupRoutes");
const adminProctorAllocationRoutes = require("./routes/adminProctorAllocationRoutes");
const adminProctorHandoverRoutes = require("./routes/adminProctorHandoverRoutes");
const studentPersonalDetailsRoutes = require("./routes/studentPersonalDetailsRoutes");
const adminStudentPersonalDetailsRoutes = require("./routes/adminStudentPersonalDetailsRoutes");
const proctorStudentPersonalDetailsRoutes = require("./routes/proctorStudentPersonalDetailsRoutes");
const studentAcademicDetailsRoutes = require("./routes/studentAcademicDetailsRoutes");
const adminStudentAcademicDetailsRoutes = require("./routes/adminStudentAcademicDetailsRoutes");
const proctorStudentAcademicDetailsRoutes = require("./routes/proctorStudentAcademicDetailsRoutes");
const adminStudentSemesterRecordRoutes = require("./routes/adminStudentSemesterRecordRoutes");
const adminStudentSemesterSubjectRoutes = require("./routes/adminStudentSemesterSubjectRoutes");
const adminStudentSubjectAssessmentRoutes = require("./routes/adminStudentSubjectAssessmentRoutes");
const adminStudentSubjectAttendanceRoutes = require("./routes/adminStudentSubjectAttendanceRoutes");
const proctorSemesterProgressionRoutes = require("./routes/proctorSemesterProgressionRoutes");
const studentSurveyRoutes = require("./routes/studentSurveyRoutes");
const proctorSurveyRoutes = require("./routes/proctorSurveyRoutes");
const proctorParentInteractionRoutes = require("./routes/proctorParentInteractionRoutes");
const studentPlacementRoutes = require("./routes/studentPlacementRoutes");
const proctorPlacementRoutes = require("./routes/proctorPlacementRoutes");
const studentAchievementRoutes = require("./routes/studentAchievementRoutes");
const proctorAchievementRoutes = require("./routes/proctorAchievementRoutes");
const studentActivityRoutes = require("./routes/studentActivityRoutes");
const proctorActivityRoutes = require("./routes/proctorActivityRoutes");
const studentMeetingRoutes = require("./routes/studentMeetingRoutes");
const proctorMeetingRoutes = require("./routes/proctorMeetingRoutes");
const adminAnnouncementRoutes = require("./routes/adminAnnouncementRoutes");
const proctorAnnouncementRoutes = require("./routes/proctorAnnouncementRoutes");
const studentAnnouncementRoutes = require("./routes/studentAnnouncementRoutes");
const adminAttendanceRoutes = require("./routes/adminAttendanceRoutes");
const adminMarksRoutes = require("./routes/adminMarksRoutes");
const studentAttendanceRoutes = require("./routes/studentAttendanceRoutes");
const proctorAttendanceRoutes = require("./routes/proctorAttendanceRoutes");
const proctorMarksRoutes = require("./routes/proctorMarksRoutes");
const studentClubRoutes = require("./routes/studentClubRoutes");
const proctorClubRoutes = require("./routes/proctorClubRoutes");
const studentMarksRoutes = require("./routes/studentMarksRoutes");
const adminProfileRoutes = require("./routes/adminProfileRoutes");
const adminProctorRoutes = require("./routes/adminProctorRoutes");
const profilePhotoRoutes = require("./routes/profilePhotoRoutes");
const adminRegistrationYearRoutes = require("./routes/adminRegistrationYearRoutes");

const app = express();

app.use(
  cors({
    origin: [
      "https://hoppscotch.io",
      "http://localhost:5173",
    ],
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.use("/test-upload", uploadTestRoutes);
app.use("/test-excel", excelTestRoutes);
app.use("/test-csv", csvTestRoutes);
app.use("/api/auth", authRoutes);
// Protect Admin profile endpoints.
app.use(
  "/api/admin/profile",
  authenticateToken,
  authorizeRoles("admin"),
  adminProfileRoutes
);
// Admin Proctor listing routes.
app.use(
  "/api/admin/proctors",
  adminProctorRoutes
);
// Public routes for Proctor invitation verification and registration.
app.use("/api/proctor-registration", proctorRegistrationRoutes);
// Protect all student-import endpoints for authenticated Admin users.
app.use(
  "/api/admin/student-import",
  authenticateToken,
  authorizeRoles("admin"),
  adminStudentImportRoutes
);
// Protect all Proctor invitation endpoints for authenticated Admin users.
app.use(
  "/api/admin/proctor-invitations",
  authenticateToken,
  authorizeRoles("admin"),
  adminProctorInvitationRoutes
);
// Protect Proctor profile endpoints.
app.use("/api/proctor/profile", proctorProfileRoutes);
// Protect Proctor group discovery endpoints.
app.use(
  "/api/proctor/groups",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorGroupRoutes
);
// Protect Proctor allocation endpoints for authenticated Admin users.
app.use(
  "/api/admin/proctor-allocation",
  adminProctorAllocationRoutes
);
// Protect Proctor handover endpoints for authenticated Admin users.
app.use(
  "/api/admin/proctor-allocation",
  adminProctorHandoverRoutes
);
// Protect registration-year management endpoints for Admin users.
app.use(
  "/api/admin/registration-years",
  authenticateToken,
  authorizeRoles("admin"),
  adminRegistrationYearRoutes
);
app.use(
  "/api/student/personal-details",
  studentPersonalDetailsRoutes
);
app.use(
  "/api/admin/student-personal-details",
  adminStudentPersonalDetailsRoutes
);
app.use(
  "/api/proctor/student-personal-details",
  proctorStudentPersonalDetailsRoutes
);
app.use(
  "/api/student/academic-details",
  studentAcademicDetailsRoutes
);
app.use(
  "/api/admin/student-academic-details",
  adminStudentAcademicDetailsRoutes
);
app.use(
  "/api/proctor/student-academic-details",
  proctorStudentAcademicDetailsRoutes
);
app.use(
  "/api/admin/student-semester-records",
  adminStudentSemesterRecordRoutes
);
app.use(
  "/api/admin/student-semester-subjects",
  adminStudentSemesterSubjectRoutes
);
app.use(
  "/api/admin/student-subject-assessments",
  adminStudentSubjectAssessmentRoutes
);
app.use(
  "/api/admin/student-subject-attendance",
  adminStudentSubjectAttendanceRoutes
);
// Admin Attendance Routes
app.use(
  "/api/admin/attendance",
  authenticateToken,
  authorizeRoles("admin"),
  adminAttendanceRoutes
);
// Admin Marks Routes
app.use(
  "/api/admin/marks",
  authenticateToken,
  authorizeRoles("admin"),
  adminMarksRoutes
);
// Student Attendance Routes
app.use(
  "/api/student/attendance",
  authenticateToken,
  authorizeRoles("student"),
  studentAttendanceRoutes
);
// Proctor Attendance Routes
app.use(
  "/api/proctor/attendance",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorAttendanceRoutes
);
// Proctor Marks Routes
app.use(
  "/api/proctor/marks",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorMarksRoutes
);
// Protect semester progression endpoints for authenticated Proctors.
app.use(
  "/api/proctor/semester-progression",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorSemesterProgressionRoutes
);
// Student Survey Routes
app.use(
  "/api/student/surveys",
  authenticateToken,
  authorizeRoles("student"),
  studentSurveyRoutes
);
// Proctor Survey Routes
app.use(
  "/api/proctor/surveys",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorSurveyRoutes
);
// Proctor Parent/Guardian Interaction Routes
app.use(
  "/api/proctor/parent-interactions",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorParentInteractionRoutes
);
// Student Placement Routes
app.use(
  "/api/student/placements",
  authenticateToken,
  authorizeRoles("student"),
  studentPlacementRoutes
);
// Proctor Placement Routes
app.use(
  "/api/proctor/placements",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorPlacementRoutes
);
// Student Achievement Routes
app.use(
  "/api/student/achievements",
  authenticateToken,
  authorizeRoles("student"),
  studentAchievementRoutes
);
// Proctor Achievement Routes
app.use(
  "/api/proctor/achievements",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorAchievementRoutes
);
// Student Activity Routes
app.use(
  "/api/student/activities",
  authenticateToken,
  authorizeRoles("student"),
  studentActivityRoutes
);
// Proctor Activity Routes
app.use(
  "/api/proctor/activities",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorActivityRoutes
);
// Student Meeting Routes
app.use(
  "/api/student/meetings",
  authenticateToken,
  authorizeRoles("student"),
  studentMeetingRoutes
);
// Proctor Meeting Routes
app.use(
  "/api/proctor/meetings",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorMeetingRoutes
);
// Admin Announcement Routes
app.use(
  "/api/admin/announcements",
  authenticateToken,
  authorizeRoles("admin"),
  adminAnnouncementRoutes
);
// Proctor Announcement Routes
app.use(
  "/api/proctor/announcements",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorAnnouncementRoutes
);
// Student Announcement Routes
app.use(
  "/api/student/announcements",
  authenticateToken,
  authorizeRoles("student"),
  studentAnnouncementRoutes
);
// Student Club Routes
app.use(
  "/api/student/clubs",
  authenticateToken,
  authorizeRoles("student"),
  studentClubRoutes
);
// Proctor Club Routes
app.use(
  "/api/proctor/clubs",
  authenticateToken,
  authorizeRoles("proctor"),
  proctorClubRoutes
);
// Student Marks Routes
app.use(
  "/api/student/marks",
  authenticateToken,
  authorizeRoles("student"),
  studentMarksRoutes
);
// Shared profile-photo routes for Admin, Proctor and Student.
app.use("/api/profile/photo", profilePhotoRoutes);

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Digital Proctor Management API is running",
  });
});

app.get("/health/db", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Database health check failed:", error.message);

    res.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});

module.exports = app;