import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  navigationForRole,
  pageTitleForPath,
} from "../navigation/roleNavigation";
import ProfileAvatar from "./ProfileAvatar";

const ROLE_LABELS = {
  admin: "Administrator",
  proctor: "Proctor",
  student: "Student",
};

function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const roleLabel = ROLE_LABELS[user.role] || "User";
  const pageTitle = pageTitleForPath(user.role, pathname);
  const navigation = navigationForRole(user.role);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <p className="brand-mark">DPMS</p>
          <p className="brand-subtitle">Digital Proctor</p>
        </div>

        <nav className="side-nav" aria-label={`${roleLabel} navigation`}>
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={Boolean(item.end)}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link
            to={`/${user.role}/profile`}
            className="sidebar-profile-link"
            title="View my profile"
          >
            <ProfileAvatar username={user.username} />

            <span className="sidebar-profile-text">
              <span className="user-name">{user.username}</span>
              <span className="user-role">{roleLabel}</span>
            </span>
          </Link>

          <button type="button" className="button button-quiet" onClick={logout}>
            Log out
          </button>
        </div>

      </aside>

      <div className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{roleLabel}</p>
            <h1>{pageTitle}</h1>
          </div>
        </header>
        <main className="content">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}

export default AppLayout;
