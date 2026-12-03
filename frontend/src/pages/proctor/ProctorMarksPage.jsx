import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorGroupMarks,
  getProctorGroups,
} from "../../api/proctorApi";
import "./ProctorDashboard.css";
import "./ProctorMarksPage.css";

const COMPONENTS = ["IA1", "IA2", "IA3", "SEE"];

// The backend sets currentSemester only when it is unambiguous.
function hasCurrentSemester(group) {
  return group.currentSemester !== null && group.currentSemester !== undefined;
}

function hasMarks(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function hasStatus(value) {
  return typeof value === "string" && value.trim() !== "";
}

// Show a backend text value as returned, only replacing underscores.
function plainText(value) {
  return String(value).trim().replace(/_/g, " ");
}

function attemptTypeLabel(attemptType) {
  if (!hasStatus(attemptType)) {
    return "Attempt";
  }

  const text = plainText(attemptType);

  return text.charAt(0).toUpperCase() + text.slice(1);
}

// One mark cell. The three cases are kept visibly different:
//   - a recorded mark (including 0)     -> the number, shown as returned
//   - no mark but a status from backend -> the status text in a badge
//   - neither mark nor status           -> "Not uploaded"
function MarkCell({ entry }) {
  const marks = entry?.marks;
  const status = entry?.status;

  if (hasMarks(marks)) {
    return (
      <span className="marks-value">
        {String(marks)}
        {hasStatus(status) ? (
          <span className="marks-status-note">{plainText(status)}</span>
        ) : null}
      </span>
    );
  }

  if (hasStatus(status)) {
    return <span className="badge badge-warning">{plainText(status)}</span>;
  }

  return <span className="marks-empty">Not uploaded</span>;
}

function GroupPicker({ groupsState, selectedGroupId, onSelect, onRetry }) {
  const { status, groups, message } = groupsState;

  return (
    <section className="panel">
      <h2>Select a group</h2>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading your assigned groups...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}

      {status === "ready" && groups.length === 0 ? (
        <div className="proctor-state">
          <p>
            No groups are assigned to you yet. Groups appear here once an
            administrator allocates them to you.
          </p>
        </div>
      ) : null}

      {status === "ready" && groups.length > 0 ? (
        <div className="proctor-group-grid">
          {groups.map((group) => (
            <button
              key={group.groupId}
              type="button"
              className="proctor-group-card"
              aria-pressed={group.groupId === selectedGroupId}
              onClick={() => onSelect(group)}
            >
              <span className="proctor-group-title">{group.groupName}</span>
              <dl className="proctor-group-meta">
                <div>
                  <dt>Registration year</dt>
                  <dd>{group.academicYear}</dd>
                </div>
                <div>
                  <dt>Section</dt>
                  <dd>{group.section || "Not set"}</dd>
                </div>
                <div>
                  <dt>Students</dt>
                  <dd>{group.studentCount}</dd>
                </div>
                {hasCurrentSemester(group) ? (
                  <div>
                    <dt>Current semester</dt>
                    <dd>{group.currentSemester}</dd>
                  </div>
                ) : null}
              </dl>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function AttemptBlock({ attempt }) {
  const subjects = Array.isArray(attempt.subjects) ? attempt.subjects : [];
  const isRegular =
    typeof attempt.attemptType === "string" &&
    attempt.attemptType.trim().toLowerCase() === "regular";

  return (
    <div className="marks-attempt">
      <div className="marks-attempt-header">
        <span className={isRegular ? "badge badge-valid" : "badge badge-warning"}>
          {attemptTypeLabel(attempt.attemptType)}
        </span>
        <span>Attempt {attempt.attemptNumber}</span>
      </div>

      {subjects.length === 0 ? (
        <p className="marks-student-note">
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
    </div>
  );
}

function MarksResults({ group, semester, students }) {
  const studentsWithRecords = students.filter(
    (student) => Array.isArray(student.attempts) && student.attempts.length > 0
  ).length;

  const subjectRecords = students.reduce(
    (total, student) =>
      total +
      (Array.isArray(student.attempts)
        ? student.attempts.reduce(
            (attemptTotal, attempt) =>
              attemptTotal +
              (Array.isArray(attempt.subjects) ? attempt.subjects.length : 0),
            0
          )
        : 0),
    0
  );

  const heading = (
    <>
      <h2>
        {group.groupName} - Semester {semester}
      </h2>
      <p className="marks-meta">
        Registration year {group.academicYear}
        {group.section ? `, Section ${group.section}` : ""}
      </p>
    </>
  );

  if (students.length === 0) {
    return (
      <section className="panel">
        {heading}
        <div className="proctor-state">
          <p>There are no active students in this group.</p>
        </div>
      </section>
    );
  }

  if (subjectRecords === 0) {
    return (
      <section className="panel">
        {heading}
        <div className="proctor-state">
          <p>
            No marks have been uploaded for Semester {semester} in this group
            yet. Marks appear here after an administrator uploads them for an
            active semester.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      {heading}

      <div className="stat-grid marks-summary">
        <div className="stat-card">
          <strong>{students.length}</strong>
          <span>Students</span>
        </div>
        <div className="stat-card">
          <strong>{studentsWithRecords}</strong>
          <span>With a semester record</span>
        </div>
        <div className="stat-card">
          <strong>{subjectRecords}</strong>
          <span>Subject records</span>
        </div>
      </div>

      <p className="marks-legend">
        A number (including 0) is a recorded mark. A labelled badge is a status
        recorded without a mark. &ldquo;Not uploaded&rdquo; means neither a
        mark nor a status exists yet. Marks are read-only.
      </p>

      <div className="marks-student-list">
        {students.map((student) => {
          const attempts = Array.isArray(student.attempts)
            ? student.attempts
            : [];

          return (
            <article key={student.intakeStudentId} className="marks-student">
              <div className="marks-student-header">
                <span className="marks-student-name">
                  {student.usn} - {student.studentName || "Name not available"}
                </span>
                {student.section ? (
                  <span className="marks-student-sub">
                    Section {student.section}
                  </span>
                ) : null}
              </div>

              {attempts.length === 0 ? (
                <p className="marks-student-note">
                  No active Semester {semester} record exists for this student.
                </p>
              ) : (
                attempts.map((attempt) => (
                  <AttemptBlock
                    key={attempt.semesterRecordId}
                    attempt={attempt}
                  />
                ))
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ProctorMarksPage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });
  const [groupsReload, setGroupsReload] = useState(0);

  const [selectedGroupId, setSelectedGroupId] = useState(null);

  const [request, setRequest] = useState(null);
  const [marksState, setMarksState] = useState({
    status: "idle",
    students: [],
    message: "",
  });

  // Groups: only groups assigned to the logged-in Proctor are returned.
  useEffect(() => {
    let ignore = false;

    async function loadGroups() {
      try {
        const response = await getProctorGroups();
        const groups = response.data?.data?.groups;

        if (!ignore) {
          setGroupsState({
            status: "ready",
            groups: Array.isArray(groups) ? groups : [],
            message: "",
          });
        }
      } catch (requestError) {
        if (!ignore) {
          setGroupsState({
            status: "error",
            groups: [],
            message: getErrorMessage(
              requestError,
              "Unable to load your assigned groups."
            ),
          });
        }
      }
    }

    loadGroups();

    return () => {
      ignore = true;
    };
  }, [groupsReload]);

  // Marks: fetched for the requested group and its current semester. The
  // cleanup flag drops late responses after the selection changes.
  useEffect(() => {
    if (!request) {
      return undefined;
    }

    let ignore = false;

    async function loadMarks() {
      try {
        const response = await getProctorGroupMarks(
          request.groupId,
          request.semester
        );
        const data = response.data;

        if (
          !data ||
          !Array.isArray(data.students) ||
          Number(data.groupId) !== Number(request.groupId) ||
          Number(data.semesterNumber) !== Number(request.semester)
        ) {
          throw new Error("Unexpected marks response.");
        }

        if (!ignore) {
          setMarksState({
            status: "ready",
            students: data.students,
            message: "",
          });
        }
      } catch (requestError) {
        if (!ignore) {
          setMarksState({
            status: "error",
            students: [],
            message: getErrorMessage(
              requestError,
              "Unable to load marks for this group and semester."
            ),
          });
        }
      }
    }

    loadMarks();

    return () => {
      ignore = true;
    };
  }, [request]);

  const selectedGroup =
    groupsState.groups.find((group) => group.groupId === selectedGroupId) ||
    null;

  const semesterUnknown =
    selectedGroup !== null && !hasCurrentSemester(selectedGroup);

  function resetResults() {
    setRequest(null);
    setMarksState({ status: "idle", students: [], message: "" });
  }

  function startRequest(groupId, semester) {
    setRequest({ groupId, semester });
    setMarksState({ status: "loading", students: [], message: "" });
  }

  function handleSelectGroup(group) {
    if (group.groupId === selectedGroupId) {
      return;
    }

    setSelectedGroupId(group.groupId);

    // Use only the backend's unambiguous currentSemester. Never guess.
    if (hasCurrentSemester(group)) {
      startRequest(group.groupId, group.currentSemester);
      return;
    }

    resetResults();
  }

  function handleRetryMarks() {
    if (request) {
      startRequest(request.groupId, request.semester);
    }
  }

  function handleRetryGroups() {
    setSelectedGroupId(null);
    resetResults();
    setGroupsState({ status: "loading", groups: [], message: "" });
    setGroupsReload((count) => count + 1);
  }

  const requestGroup =
    request && groupsState.groups.length > 0
      ? groupsState.groups.find((group) => group.groupId === request.groupId)
      : null;

  return (
    <div className="stack">
      <GroupPicker
        groupsState={groupsState}
        selectedGroupId={selectedGroupId}
        onSelect={handleSelectGroup}
        onRetry={handleRetryGroups}
      />

      {semesterUnknown ? (
        <section className="panel">
          <h2>{selectedGroup.groupName}</h2>
          <div className="proctor-state">
            <p className="form-warning">
              The current semester of this group could not be determined, so
              marks cannot be shown. Please contact an administrator.
            </p>
          </div>
        </section>
      ) : null}

      {marksState.status === "loading" ? (
        <section className="panel">
          <div className="proctor-state" role="status">
            <p>Loading marks...</p>
          </div>
        </section>
      ) : null}

      {marksState.status === "error" ? (
        <section className="panel">
          <h2>Marks</h2>
          <div className="proctor-state">
            <p className="form-error">{marksState.message}</p>
            <button
              type="button"
              className="button"
              onClick={handleRetryMarks}
            >
              Try again
            </button>
          </div>
        </section>
      ) : null}

      {marksState.status === "ready" && requestGroup ? (
        <MarksResults
          group={requestGroup}
          semester={request.semester}
          students={marksState.students}
        />
      ) : null}
    </div>
  );
}

export default ProctorMarksPage;