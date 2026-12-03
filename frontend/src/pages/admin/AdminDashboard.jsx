import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../api/client";
import { getFinalizedRegistrationYears } from "../../api/proctorAllocationApi";
import "./AdminDashboard.css";

function AdminDashboard() {
  const [yearsState, setYearsState] = useState({
    status: "loading",
    registrationYears: [],
    message: "",
  });

  const [reload, setReload] = useState(0);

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

  useEffect(() => {
    let ignore = false;

    async function loadRegistrationYears() {
      setYearsState({
        status: "loading",
        registrationYears: [],
        message: "",
      });

      try {
        const response = await getFinalizedRegistrationYears();
        const registrationYears = response.data?.registrationYears;

        if (!Array.isArray(registrationYears)) {
          throw new Error("Unexpected registration-year response.");
        }

        if (!ignore) {
          setYearsState({
            status: "ready",
            registrationYears,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setYearsState({
            status: "error",
            registrationYears: [],
            message: getErrorMessage(
              error,
              "Unable to load registration years."
            ),
          });
        }
      }
    }

    loadRegistrationYears();

    return () => {
      ignore = true;
    };
  }, [reload]);

  function handleRetry() {
    setReload((count) => count + 1);
  }

  const totalStudents = yearsState.registrationYears.reduce(
    (total, year) => total + Number(year.totalStudents || 0),
    0
  );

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
        <div className="admin-groups-heading">
          <div>
            <h2>My Groups</h2>

            {yearsState.status === "ready" ? (
              <p>
                {yearsState.registrationYears.length} registration years
                {" · "}
                {totalStudents} students
              </p>
            ) : (
              <p>
                Select a registration year to view its allocated
                Proctor groups.
              </p>
            )}
          </div>

          <button
            type="button"
            className="admin-groups-refresh"
            onClick={handleRetry}
            disabled={yearsState.status === "loading"}
          >
            Refresh
          </button>
        </div>

        {yearsState.status === "loading" ? (
          <div className="admin-groups-state" role="status">
            Loading registration years...
          </div>
        ) : null}

        {yearsState.status === "error" ? (
          <div className="admin-groups-state">
            <p className="form-error">{yearsState.message}</p>
            <button
              type="button"
              className="button"
              onClick={handleRetry}
            >
              Try again
            </button>
          </div>
        ) : null}

        {yearsState.status === "ready" &&
        yearsState.registrationYears.length === 0 ? (
          <div className="admin-groups-state">
            <p>No finalized registration years are available yet.</p>
            <Link to="/admin/registration-years">
              Manage Registration Years →
            </Link>
          </div>
        ) : null}

        {yearsState.status === "ready" &&
        yearsState.registrationYears.length > 0 ? (
          <div className="admin-groups-grid">
            {yearsState.registrationYears.map((year) => (
              <Link
                key={year.intakeId}
                to={`/admin/registration-years/${encodeURIComponent(
                  year.academicYear
                )}/groups`}
                className="admin-group-card"
              >
                <div className="admin-group-card-heading">
                  <h3>{year.academicYear}</h3>
                  <span>View Groups →</span>
                </div>

                <dl>
                  <div>
                    <dt>Current Semester</dt>
                    <dd>
                      {year.currentSemester !== null &&
                      year.currentSemester !== undefined
                        ? `Semester ${year.currentSemester}`
                        : "Not available"}
                    </dd>
                  </div>

                  <div>
                    <dt>Total Students</dt>
                    <dd>{Number(year.totalStudents || 0)}</dd>
                  </div>
                </dl>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <section className="admin-dashboard-section">
        <h2>Administration Workspace</h2>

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