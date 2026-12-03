
import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { getMySemesterMarks } from "../../api/studentMarksApi";
import "./StudentMarksPage.css";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const COMPONENTS = ["IA1", "IA2", "IA3", "SEE"];

function hasMarks(value) {
  return (
    value !== null &&
    value !== undefined &&
    String(value).trim() !== ""
  );
}

function hasStatus(value) {
  return typeof value === "string" && value.trim() !== "";
}

function formatStatus(value) {
  const text = String(value).trim().replace(/_/g, " ");

  if (["absent", "ab"].includes(text.toLowerCase())) {
    return "AB (Absent)";
  }

  return text;
}

function attemptTypeLabel(value) {
  if (!hasStatus(value)) {
    return "Attempt";
  }

  const text = value.trim().replace(/_/g, " ");

  return text.charAt(0).toUpperCase() + text.slice(1);
}

function MarkCell({ entry }) {
  const marks = entry?.marks;
  const status = entry?.status;

  if (hasMarks(marks)) {
    return (
      <span className="student-marks-value">
        {String(marks)}
        {hasStatus(status) ? (
          <span className="student-marks-status-note">
            {formatStatus(status)}
          </span>
        ) : null}
      </span>
    );
  }

  if (hasStatus(status)) {
    const isAbsent = ["absent", "ab"].includes(
      status.trim().toLowerCase()
    );

    return (
      <span
        className={
          isAbsent
            ? "badge badge-invalid"
            : "badge badge-warning"
        }
      >
        {formatStatus(status)}
      </span>
    );
  }

  return <span className="student-marks-empty">Not uploaded</span>;
}

function AttemptBlock({ attempt }) {
  const subjects = Array.isArray(attempt.subjects)
    ? attempt.subjects
    : [];

  const isRegular =
    typeof attempt.attemptType === "string" &&
    attempt.attemptType.trim().toLowerCase() === "regular";

  return (
    <article className="student-marks-attempt">
      <div className="student-marks-attempt-header">
        <div>
          <span
            className={
              isRegular
                ? "badge badge-valid"
                : "badge badge-warning"
            }
          >
            {attemptTypeLabel(attempt.attemptType)}
          </span>

          <span className="student-marks-attempt-number">
            Attempt {attempt.attemptNumber}
          </span>
        </div>

        <span className="student-marks-year">
          Registration year: {attempt.academicYear || "Not available"}
        </span>
      </div>

      {subjects.length === 0 ? (
        <p className="student-marks-empty-note">
          No subjects or marks have been recorded for this attempt yet.
        </p>
      ) : (
        <div className="table-wrap">
          <table
            className="data-table"
            aria-label={`${attemptTypeLabel(attempt.attemptType)} attempt ${
              attempt.attemptNumber
            } marks`}
          >
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Subject code</th>
                <th scope="col">Subject</th>

                {COMPONENTS.map((component) => (
                  <th key={component} scope="col">
                    {component}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {subjects.map((subject, index) => (
                <tr key={`${subject.subjectCode}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{subject.subjectCode}</td>
                  <td>{subject.subjectName}</td>

                  {COMPONENTS.map((component) => (
                    <td key={component}>
                      <MarkCell entry={subject[component]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}

function StudentMarksPage() {
  const [selectedSemester, setSelectedSemester] = useState("");
  const [reload, setReload] = useState(0);

  const [marksState, setMarksState] = useState({
    status: "idle",
    attempts: [],
    message: "",
  });

  useEffect(() => {
    if (!selectedSemester) {
      setMarksState({
        status: "idle",
        attempts: [],
        message: "",
      });

      return undefined;
    }

    let ignore = false;

    async function loadMarks() {
      setMarksState({
        status: "loading",
        attempts: [],
        message: "",
      });

      try {
        const response = await getMySemesterMarks(selectedSemester);
        const data = response.data;

        if (
          !data ||
          !Array.isArray(data.attempts) ||
          Number(data.semesterNumber) !== Number(selectedSemester)
        ) {
          throw new Error("Unexpected marks response.");
        }

        if (!ignore) {
          setMarksState({
            status: "ready",
            attempts: data.attempts,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setMarksState({
            status: "error",
            attempts: [],
            message: getErrorMessage(
              error,
              "Unable to load your marks."
            ),
          });
        }
      }
    }

    loadMarks();

    return () => {
      ignore = true;
    };
  }, [selectedSemester, reload]);

  function handleSemesterChange(event) {
    setSelectedSemester(event.target.value);
    setReload(0);
  }

  function handleRefresh() {
    setReload((count) => count + 1);
  }

  const attempts = marksState.attempts;

  const subjectRecords = attempts.reduce(
    (total, attempt) =>
      total +
      (Array.isArray(attempt.subjects)
        ? attempt.subjects.length
        : 0),
    0
  );

  return (
    <div className="stack student-marks-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>My Marks Card</h2>
            <p>
              View your semester-wise Internal Assessment and SEE marks.
              All marks are read-only.
            </p>
          </div>

          <button
            type="button"
            className="button button-quiet"
            onClick={handleRefresh}
            disabled={
              !selectedSemester || marksState.status === "loading"
            }
          >
            Refresh
          </button>
        </div>

        <div className="student-marks-controls">
          <label htmlFor="student-marks-semester">
            Select semester
          </label>

          <select
            id="student-marks-semester"
            value={selectedSemester}
            onChange={handleSemesterChange}
          >
            <option value="">Select a semester</option>

            {SEMESTERS.map((semester) => (
              <option key={semester} value={semester}>
                Semester {semester}
              </option>
            ))}
          </select>
        </div>

        {marksState.status === "idle" && !selectedSemester ? (
          <div className="student-marks-state">
            <p>
              Select a semester to view your marks and assessment attempts.
            </p>
          </div>
        ) : null}

        {marksState.status === "loading" ? (
          <div className="student-marks-state" role="status">
            <p>Loading your marks...</p>
          </div>
        ) : null}

        {marksState.status === "error" ? (
          <div className="student-marks-state">
            <p className="form-error">{marksState.message}</p>

            <button
              type="button"
              className="button"
              onClick={handleRefresh}
            >
              Try again
            </button>
          </div>
        ) : null}

        {marksState.status === "ready" && attempts.length === 0 ? (
          <div className="student-marks-state">
            <p>
              No semester records were found for Semester {selectedSemester}.
            </p>
          </div>
        ) : null}

        {marksState.status === "ready" && attempts.length > 0 ? (
          <>
            <div className="stat-grid student-marks-summary">
              <div className="stat-card">
                <strong>{attempts.length}</strong>
                <span>Semester attempts</span>
              </div>

              <div className="stat-card">
                <strong>{subjectRecords}</strong>
                <span>Subject records</span>
              </div>
            </div>

            <p className="student-marks-legend">
              A number, including 0, represents recorded marks. A status
              badge appears when no numerical mark is recorded.
              "Not uploaded" means neither a mark nor a status is available.
            </p>

            <div className="student-marks-attempt-list">
              {attempts.map((attempt) => (
                <AttemptBlock
                  key={attempt.semesterRecordId}
                  attempt={attempt}
                />
              ))}
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

export default StudentMarksPage;
