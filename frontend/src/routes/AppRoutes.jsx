import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import ProtectedRoute from "../components/ProtectedRoute";
import { homePathForRole, useAuth } from "../context/AuthContext";
import LoginPage from "../pages/LoginPage";
import AdminDashboard from "../pages/admin/AdminDashboard";
import ProctorDashboard from "../pages/proctor/ProctorDashboard";
import ProctorRegisterPage from "../pages/proctor/ProctorRegisterPage";
import StudentDashboard from "../pages/student/StudentDashboard";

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

function RolePage({ allowedRole, children }) {
  return (
    <ProtectedRoute allowedRole={allowedRole}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/proctor/register" element={<ProctorRegisterPage />} />
      <Route
        path="/admin"
        element={
          <RolePage allowedRole="admin">
            <AdminDashboard />
          </RolePage>
        }
      />
      <Route
        path="/proctor"
        element={
          <RolePage allowedRole="proctor">
            <ProctorDashboard />
          </RolePage>
        }
      />
      <Route
        path="/student"
        element={
          <RolePage allowedRole="student">
            <StudentDashboard />
          </RolePage>
        }
      />
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default AppRoutes;
