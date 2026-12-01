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
import ProctorDashboard from "../pages/proctor/ProctorDashboard";
import ProctorRegisterPage from "../pages/proctor/ProctorRegisterPage";
import StudentDashboard from "../pages/student/StudentDashboard";

const DASHBOARDS = {
  admin: <AdminDashboard />,
  proctor: <ProctorDashboard />,
  student: <StudentDashboard />,
};

const ROUTE_ELEMENTS = {
  "/admin/attendance": <AdminAttendancePage />,
  "/admin/marks": <AdminMarksPage />,
  "/admin/announcements": <AdminAnnouncementsPage />,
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
