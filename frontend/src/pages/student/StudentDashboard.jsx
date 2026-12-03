
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyOfficialDetails } from "../../api/studentProfileApi";
import { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import "./StudentDashboard.css";

const QUICK_LINKS = [
  {
    title: "My Profile",
    description: "View your official, academic and personal details.",
    path: "/student/profile",
  },
  {
    title: "Surveys",
    description: "Complete available surveys and view Proctor feedback.",
    path: "/student/surveys",
  },
  {
    title: "Announcements",
    description: "Read updates shared by your Admin and Proctor.",
    path: "/student/announcements",
  },
  {
    title: "Attendance",
    description: "Check your subject-wise attendance percentages.",
    path: "/student/attendance",
  },
  {
    title: "Marks Card",
    description: "View your semester-wise assessment marks.",
    path: "/student/marks",
  },
];

function StudentDashboard() {
  const { user } = useAuth();

  const [profileState, setProfileState] = useState({
    status: "loading",
    details: null,
    message: "",
  });

  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadStudentDetails() {
      setProfileState({
        status: "loading",
        details: null,
        message: "",
      });

      try {
        const response = await getMyOfficialDetails();
        const details = response.data?.data;

        if (!details) {
          throw new Error("Student details are not available.");
        }

        if (!ignore) {
          setProfileState({
            status: "ready",
            details,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setProfileState({
            status: "error",
            details: null,
            message: getErrorMessage(
              error,
              "Unable to load your academic information."
            ),
          });
        }
      }
    }

    loadStudentDetails();

    return () => {
      ignore = true;
    };
  }, [reload]);

  function handleRetry() {
    setReload((count) => count + 1);
  }

  const details = profileState.details;

  const studentName =
    details?.fullName || user?.username || "Student";

  return (
    <div className="stack student-dashboard">
      <section className="panel student-dashboard-welcome">
        <div>
          <p className="eyebrow">Student Workspace</p>
          <h2>Welcome, {studentName}</h2>
          <p>
            Welcome to your Digital Proctor Management System dashboard.
            Access your academic information and student services from here.
          </p>
        </div>
      </section>

      <section className="panel">
        <h2>My Academic Information</h2>

        {profileState.status === "loading" ? (
          <p className="muted" role="status">
            Loading your academic information...
          </p>
        ) : null}

        {profileState.status === "error" ? (
          <div className="student-dashboard-state">
            <p className="form-error">{profileState.message}</p>
            <button
              type="button"
              className="button"
              onClick={handleRetry}
            >
              Try again
            </button>
          </div>
        ) : null}

        {profileState.status === "ready" && details ? (
          <div className="student-dashboard-info">
            <div>
              <span>USN</span>
              <strong>{details.usn || "Not available"}</strong>
            </div>

            <div>
              <span>Registration Year</span>
              <strong>{details.academicYear || "Not available"}</strong>
            </div>

            <div>
              <span>Section</span>
              <strong>{details.section || "Not available"}</strong>
            </div>

            <div>
              <span>Current Semester</span>
              <strong>{details.currentSemester ?? "Not available"}</strong>
            </div>
          </div>
        ) : null}

        <div className="student-dashboard-profile-link">
          <Link to="/student/profile">View My Profile</Link>
        </div>
      </section>

      <section className="panel">
        <h2>Student Services</h2>
        <p>
          Quickly access your academic records and available student services.
        </p>

        <div className="student-dashboard-links">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="student-dashboard-link-card"
            >
              <strong>{item.title}</strong>
              <span>{item.description}</span>
              <span className="student-dashboard-link-label">
                Open section →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default StudentDashboard;
