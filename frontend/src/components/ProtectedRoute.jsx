import { Navigate } from "react-router-dom";
import { homePathForRole, useAuth } from "../context/AuthContext";

function ProtectedRoute({ allowedRole, children }) {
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

  if (user.role !== allowedRole) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;
