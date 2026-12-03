import { Link } from "react-router-dom";
import "./AdminDashboard.css";

function AdminDashboard() {
  const managementSections = [
    {
      title: "Registration Management",
      description:
        "Create registration years, import student details, and manage Proctor allocations.",
      link: "/admin/registration-years",
      linkText: "Manage Registration Years",
    },
    {
      title: "Proctor Management",
      description:
        "Invite new Proctors and manage Proctor invitations.",
      link: "/admin/proctors",
      linkText: "Manage Proctors",
    },
    {
      title: "Attendance",
      description:
        "Upload and manage student attendance records.",
      link: "/admin/attendance",
      linkText: "Manage Attendance",
    },
    {
      title: "Marks",
      description:
        "Access student internal assessment and examination marks.",
      link: "/admin/marks",
      linkText: "Manage Marks",
    },
    {
      title: "Announcements",
      description:
        "Publish announcements for students across registration years.",
      link: "/admin/announcements",
      linkText: "Manage Announcements",
    },
  ];

  return (
    <div className="admin-dashboard">
      <section className="admin-dashboard-welcome">
        <h1>Welcome, Administrator</h1>
        <p>
          Manage registration years, students, Proctors, academic
          records, and announcements from one place.
        </p>
      </section>

      <section className="admin-dashboard-section">
        <h2>Administrative Workspace</h2>

        <div className="admin-dashboard-grid">
          {managementSections.map((section) => (
            <article
              className="admin-dashboard-card"
              key={section.title}
            >
              <h3>{section.title}</h3>
              <p>{section.description}</p>

              <Link to={section.link}>
                {section.linkText} →
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default AdminDashboard;
