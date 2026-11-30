import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ROLE_LABELS = {
  admin: "Administrator",
  proctor: "Proctor",
  student: "Student",
};

function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const roleLabel = ROLE_LABELS[user.role] || "User";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <p className="brand-mark">DPMS</p>
          <p className="brand-subtitle">Digital Proctor</p>
        </div>

        <nav className="side-nav">
          <NavLink to={`/${user.role}`} end>
            Dashboard
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <p className="user-name">{user.username}</p>
          <p className="user-role">{roleLabel}</p>
          <button type="button" className="button button-quiet" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{roleLabel}</p>
            <h1>Dashboard</h1>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

export default AppLayout;
