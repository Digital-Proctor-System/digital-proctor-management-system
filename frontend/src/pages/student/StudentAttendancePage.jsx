
import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { getMyCurrentAttendance } from "../../api/studentAttendanceApi";
import "./StudentAttendancePage.css";

function formatPercent(value) {
  if (value === null || value === undefined || value === "") {
    return "N/A";
  }

  const number = Number(value);

  return Number.isFinite(number) ? `${number.toFixed(2)}%` : "N/A";
}

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  const text = String(value);
  const options = {
    day: "2-digit",
    month: "short",
    year: "numeric",
  };

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
      "en-IN",
      options
    );
  }

  const date = new Date(text);

  if (Number.isNaN(date.getTime())) {
    return text;
  }

  return date.toLocaleDateString("en-IN", options);
}

function isBelow75(value) {
  if (value === null || value === undefined || value === "") {
    return false;
  }

  const percentage = Number(value);

  return Number.isFinite(percentage) && percentage < 75;
}

function StudentAttendancePage() {
  const [attendanceState, setAttendanceState] = useState({
    status: "loading",
    data: null,
    message: "",
  });

  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadAttendance() {
      setAttendanceState({
        status: "loading",
        data: null,
        message: "",
      });

      try {
        const response = await getMyCurrentAttendance();
        const data = response.data;

        if (!data || !Array.isArray(data.attendance)) {
          throw new Error("Unexpected attendance response.");
        }

        if (!ignore) {
          setAttendanceState({
            status: "ready",
            data,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setAttendanceState({
            status: "error",
            data: null,
            message: getErrorMessage(
              error,
              "Unable to load your attendance."
            ),
          });
        }
      }
    }

    loadAttendance();

    return () => {
      ignore = true;
    };
  }, [reload]);

  function handleRefresh() {
    setReload((count) => count + 1);
  }

  const { status, data, message } = attendanceState;

  const attendance = data?.attendance || [];

  const subjectsBelow75 = attendance.filter((subject) =>
    isBelow75(subject.attendance_percentage)
  );

  const asOnDates = [
    ...new Set(
      attendance
        .map((subject) => formatDate(subject.attendance_as_on_date))
        .filter((date) => date !== "Not available")
    ),
  ];

  let asOnText = "Not available";

  if (asOnDates.length === 1) {
    asOnText = asOnDates[0];
  } else if (asOnDates.length > 1) {
    asOnText = "Varies by subject";
  }

  return (
    <div className="stack student-attendance-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>My Attendance</h2>
            <p>
              View your subject-wise attendance for the current semester.
            </p>
          </div>

          <button
            type="button"
            className="button button-quiet"
            onClick={handleRefresh}
            disabled={status === "loading"}
          >
            {status === "loading" ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {status === "loading" ? (
          <div className="student-attendance-state" role="status">
            <p>Loading your attendance...</p>
          </div>
        ) : null}

        {status === "error" ? (
          <div className="student-attendance-state">
            <p className="form-error">{message}</p>

            <button
              type="button"
              className="button"
              onClick={handleRefresh}
            >
              Try again
            </button>
          </div>
        ) : null}

        {status === "ready" && data ? (
          <>
            <div className="student-attendance-meta">
              <span>
                Current semester: <strong>{data.semesterNumber}</strong>
              </span>

              <span>
                Attempt:{" "}
                <strong>
                  {data.attemptType === "repeater" ? "Repeater" : "Regular"}
                  {" "}
                  ({data.attemptNumber})
                </strong>
              </span>

              <span>
                Attendance as on: <strong>{asOnText}</strong>
              </span>
            </div>

            <div className="stat-grid student-attendance-summary">
              <div className="stat-card">
                <strong>{attendance.length}</strong>
                <span>Subject records</span>
              </div>

              <div
                className={
                  subjectsBelow75.length > 0
                    ? "stat-card student-attendance-stat-warning"
                    : "stat-card"
                }
              >
                <strong>{subjectsBelow75.length}</strong>
                <span>Subjects below 75%</span>
              </div>
            </div>

            {attendance.length === 0 ? (
              <div className="student-attendance-state">
                <p>
                  No attendance records are available for your current
                  semester yet. Attendance will appear here after it is
                  uploaded by the administrator.
                </p>
              </div>
            ) : (
              <>
                {subjectsBelow75.length > 0 ? (
                  <div
                    className="student-attendance-alert"
                    role="alert"
                  >
                    <h3>Attendance below 75%</h3>

                    <p>
                      Your attendance is below the required 75% in the
                      following subjects. Please take the necessary steps
                      to improve it.
                    </p>

                    <ul>
                      {subjectsBelow75.map((subject) => (
                        <li key={subject.subject_code}>
                          <strong>{subject.subject_code}</strong>
                          {" - "}
                          {subject.subject_name}
                          {" : "}
                          <strong>
                            {formatPercent(subject.attendance_percentage)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="form-success student-attendance-ok">
                    Your attendance is at or above 75% in all subjects.
                  </p>
                )}

                <div className="table-wrap student-attendance-table">
                  <table
                    className="data-table"
                    aria-label="My subject-wise attendance"
                  >
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Subject code</th>
                        <th scope="col">Subject</th>
                        <th scope="col">Classes conducted</th>
                        <th scope="col">Classes attended</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">As on</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {attendance.map((subject, index) => {
                        const low = isBelow75(
                          subject.attendance_percentage
                        );

                        const noPercentage =
                          subject.attendance_percentage === null ||
                          subject.attendance_percentage === undefined;

                        return (
                          <tr
                            key={subject.subject_code}
                            className={
                              low
                                ? "student-attendance-row-low"
                                : undefined
                            }
                          >
                            <td>{index + 1}</td>
                            <td>{subject.subject_code}</td>
                            <td>{subject.subject_name}</td>
                            <td>{subject.classes_conducted}</td>
                            <td>{subject.classes_attended}</td>
                            <td>
                              {formatPercent(subject.attendance_percentage)}
                            </td>
                            <td>
                              {formatDate(subject.attendance_as_on_date)}
                            </td>
                            <td>
                              {low ? (
                                <span className="badge badge-invalid">
                                  Below 75%
                                </span>
                              ) : noPercentage ? (
                                <span className="badge badge-warning">
                                  Not available
                                </span>
                              ) : (
                                <span className="badge badge-valid">
                                  Satisfactory
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        ) : null}
      </section>
    </div>
  );
}

export default StudentAttendancePage;
