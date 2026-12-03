import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import ProtectedRoute from "../components/ProtectedRoute";
import { homePathForRole, useAuth } from "../context/AuthContext";
import { navigationForRole } from "../navigation/roleNavigation";
import LoginPage from "../pages/LoginPage";
import PlaceholderPage from "../pages/PlaceholderPage";
import AdminDashboard from "../pages/admin/AdminDashboard";
import AdminAttendancePage from "../pages/admin/AdminAttendancePage";
import AdminAnnouncementsPage from "../pages/admin/AdminAnnouncementsPage";
import AdminMarksPage from "../pages/admin/AdminMarksPage";
import ProctorAttendancePage from "../pages/proctor/ProctorAttendancePage";
import ProctorDashboard from "../pages/proctor/ProctorDashboard";
import ProctorMarksPage from "../pages/proctor/ProctorMarksPage";
import ProctorRegisterPage from "../pages/proctor/ProctorRegisterPage";
import ProctorSurveysPage from "../pages/proctor/ProctorSurveysPage";
import StudentDashboard from "../pages/student/StudentDashboard";
import ProctorAnnouncementsPage from "../pages/proctor/ProctorAnnouncementsPage";
import StudentSurveysPage from "../pages/student/StudentSurveysPage";
import StudentAnnouncementsPage from "../pages/student/StudentAnnouncementsPage";
import StudentAttendancePage from "../pages/student/StudentAttendancePage";
import StudentMarksPage from "../pages/student/StudentMarksPage";
import StudentProfilePage from "../pages/student/StudentProfilePage";
import StudentProctorBookPage from "../pages/student/StudentProctorBookPage";
import AdminRegistrationYearsPage from "../pages/admin/AdminRegistrationYearsPage";
import AdminProfilePage from "../pages/admin/AdminProfilePage";
import AdminProctorsPage from "../pages/admin/AdminProctorsPage";
import ProctorHodMeetingsPage from "../pages/proctor/ProctorHodMeetingsPage";
import ProctorParentInteractionsPage from "../pages/proctor/ProctorParentInteractionsPage";
import ProctorStudentActivitiesPage from "../pages/proctor/ProctorStudentActivitiesPage";
import ProctorProfilePage from "../pages/proctor/ProctorProfilePage";
import AdminGroupDetailsPage from "../pages/admin/AdminGroupDetailsPage";
import AdminRegistrationYearGroupsPage from "../pages/admin/AdminRegistrationYearGroupsPage";

const DASHBOARDS = {
  admin: <AdminDashboard />,
  proctor: <ProctorDashboard />,
  student: <StudentDashboard />,
};

const ROUTE_ELEMENTS = {
  "/admin/registration-years": <AdminRegistrationYearsPage />,
  "/admin/attendance": <AdminAttendancePage />,
  "/admin/marks": <AdminMarksPage />,
  "/admin/announcements": <AdminAnnouncementsPage />,
  "/proctor/attendance": <ProctorAttendancePage />,
  "/proctor/marks": <ProctorMarksPage />,
  "/proctor/surveys": <ProctorSurveysPage />,
  "/proctor/announcements": <ProctorAnnouncementsPage />,
  "/student/surveys": <StudentSurveysPage />,
  "/student/announcements": <StudentAnnouncementsPage />,
  "/student/attendance": <StudentAttendancePage />,
  "/student/marks": <StudentMarksPage />,
  "/student/profile": <StudentProfilePage />,
  "/student/proctor-book": <StudentProctorBookPage />,
  "/admin/profile": <AdminProfilePage />,
  "/admin/proctors": <AdminProctorsPage />,
  "/proctor/hod-meetings": <ProctorHodMeetingsPage />,
  "/proctor/parent-interactions": <ProctorParentInteractionsPage />,
  "/proctor/activities": <ProctorStudentActivitiesPage />,
  "/proctor/profile": <ProctorProfilePage />,
};

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="screen-center">
        <p className="muted">Checking your session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={homePathForRole(user.role)} replace />;
}

function RoleLayout({ allowedRole }) {
  return (
    <ProtectedRoute allowedRole={allowedRole}>
      <AppLayout />
    </ProtectedRoute>
  );
}

function RoleRoutes({ role }) {
  return (
    <Route element={<RoleLayout allowedRole={role} />}>
      {navigationForRole(role).map((item) => (
        <Route
          key={item.to}
          path={item.to}
          element={
            item.placeholder ? (
              <PlaceholderPage title={item.label} />
            ) : (
              ROUTE_ELEMENTS[item.to] || DASHBOARDS[role]
            )
          }
        />
      ))}

      {role === "admin" ? (
        <>
          <Route
            path="/admin/registration-years/:academicYear/groups"
            element={<AdminRegistrationYearGroupsPage />}
          />

          <Route
            path="/admin/groups/:groupId"
            element={<AdminGroupDetailsPage />}
          />
        </>
      ) : null}
    </Route>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/proctor/register" element={<ProctorRegisterPage />} />
      {RoleRoutes({ role: "admin" })}
      {RoleRoutes({ role: "proctor" })}
      {RoleRoutes({ role: "student" })}
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default AppRoutes;