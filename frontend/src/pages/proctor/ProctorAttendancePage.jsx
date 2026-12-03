import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorGroupAttendance,
  getProctorGroups,
} from "../../api/proctorApi";
import "./ProctorDashboard.css";
import "./ProctorAttendancePage.css";

function subjectKey(row) {
  return `${row.semester_record_id}|${row.subject_code}`;
}

function hasSubject(row) {
  return row.subject_code !== null && row.subject_code !== undefined;
}

// The backend sets currentSemester only when it is unambiguous.
function hasCurrentSemester(group) {
  return group.currentSemester !== null && group.currentSemester !== undefined;
}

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

  const options = { day: "2-digit", month: "short", year: "numeric" };
  const text = String(value);

  // A plain date has no timezone, so build it locally to avoid a day shift.
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-IN", options);
  }

  const date = new Date(text);

  if (Number.isNaN(date.getTime())) {
    return text;
  }

  return date.toLocaleDateString("en-IN", options);
}

// Group the flat backend rows by student, keeping the backend's order.
function buildStudents(rows) {
  const students = new Map();
  const seenSubjects = new Map();

  for (const row of rows) {
    const id = row.intake_student_id;

    if (!students.has(id)) {
      students.set(id, {
        id,
        usn: row.usn,
        fullName: row.full_name,
        section: row.section,
        semesterRecordId: row.semester_record_id,
        attemptType: row.attempt_type,
        attemptNumber: row.attempt_number,
        subjects: [],
      });
      seenSubjects.set(id, new Set());
    }

    if (hasSubject(row)) {
      const key = subjectKey(row);
      const seen = seenSubjects.get(id);

      // The notification join can repeat a subject row. Show it once.
      if (!seen.has(key)) {
        seen.add(key);
        students.get(id).subjects.push(row);
      }
    }
  }

  return Array.from(students.values());
}

// Alerts come from the backend (percentage below 75). Remove repeats.
function buildAlerts(alerts) {
  const unique = new Map();

  for (const alert of alerts) {
    const key = subjectKey(alert);

    if (!unique.has(key)) {
      unique.set(key, alert);
    }
  }

  return unique;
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

function AttendanceResults({ group, semester, rows, alerts }) {
  const students = buildStudents(rows);
  const alertMap = buildAlerts(alerts);
  const alertList = Array.from(alertMap.values());

  const subjectEntries = students.reduce(
    (total, student) => total + student.subjects.length,
    0
  );
  const studentsWithAlerts = new Set(
    alertList.map((alert) => alert.intake_student_id)
  ).size;

  const asOnDates = new Set();
  for (const student of students) {
    for (const subject of student.subjects) {
      asOnDates.add(formatDate(subject.attendance_as_on_date));
    }
  }

  let asOnText = "";
  if (asOnDates.size === 1) {
    asOnText = Array.from(asOnDates)[0];
  } else if (asOnDates.size > 1) {
    asOnText = "Varies by subject (shown in each row)";
  }

  const heading = (
    <>
      <h2>
        {group.groupName} - Semester {semester}
      </h2>
      <p className="attendance-meta">
        Registration year {group.academicYear}
        {group.section ? `, Section ${group.section}` : ""}
        {asOnText ? ` | Attendance as on: ${asOnText}` : ""}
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

  if (subjectEntries === 0) {
    return (
      <section className="panel">
        {heading}
        <div className="proctor-state">
          <p>
            No attendance records were found for Semester {semester} in this
            group. Attendance appears here after an administrator uploads it
            for an active semester.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      {heading}

      <div className="stat-grid attendance-summary">
        <div className="stat-card">
          <strong>{students.length}</strong>
          <span>Students</span>
        </div>
        <div className="stat-card">
          <strong>{subjectEntries}</strong>
          <span>Subject records</span>
        </div>
        <div
          className={
            alertList.length > 0
              ? "stat-card attendance-stat-warning"
              : "stat-card"
          }
        >
          <strong>{alertList.length}</strong>
          <span>Subjects below 75%</span>
        </div>
        <div
          className={
            studentsWithAlerts > 0
              ? "stat-card attendance-stat-warning"
              : "stat-card"
          }
        >
          <strong>{studentsWithAlerts}</strong>
          <span>Students affected</span>
        </div>
      </div>

      {alertList.length > 0 ? (
        <div className="attendance-alert-panel" role="alert">
          <h3>Attendance below 75%</h3>
          <p>
            Each entry below is one subject of one student that is below the
            75% requirement.
          </p>
          <ul className="attendance-alert-list">
            {alertList.map((alert) => (
              <li key={subjectKey(alert)}>
                <span className="attendance-alert-student">
                  {alert.usn} - {alert.full_name || "Name not available"}
                </span>
                <span className="attendance-alert-subject">
                  {alert.subject_code} {alert.subject_name}
                </span>
                <span className="attendance-alert-figures">
                  {formatPercent(alert.attendance_percentage)}
                </span>
                <span className="attendance-alert-detail">
                  Attended {alert.classes_attended} of{" "}
                  {alert.classes_conducted} classes | As on{" "}
                  {formatDate(alert.attendance_as_on_date)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="form-success attendance-ok-note">
          No subject is below 75% for this group and semester.
        </p>
      )}

      <div className="attendance-student-list">
        {students.map((student) => {
          const lowCount = student.subjects.filter((subject) =>
            alertMap.has(subjectKey(subject))
          ).length;

          return (
            <article
              key={student.id}
              className={
                lowCount > 0
                  ? "attendance-student attendance-student-low"
                  : "attendance-student"
              }
            >
              <div className="attendance-student-header">
                <div>
                  <span className="attendance-student-name">
                    {student.usn} - {student.fullName || "Name not available"}
                  </span>
                  {student.semesterRecordId ? (
                    <span className="attendance-student-sub">
                      {" "}
                      | Attempt {student.attemptNumber}
                      {student.attemptType ? ` (${student.attemptType})` : ""}
                    </span>
                  ) : null}
                </div>
                {lowCount > 0 ? (
                  <span className="badge badge-invalid">
                    {lowCount} {lowCount === 1 ? "subject" : "subjects"} below
                    75%
                  </span>
                ) : null}
              </div>

              {student.subjects.length === 0 ? (
                <p className="attendance-student-note">
                  {student.semesterRecordId
                    ? "No attendance has been uploaded for this student yet."
                    : `No active Semester ${semester} record exists for this student.`}
                </p>
              ) : (
                <div className="table-wrap">
                  <table
                    className="data-table"
                    aria-label={`Attendance of ${student.usn}`}
                  >
                    <thead>
                      <tr>
                        <th scope="col">Subject code</th>
                        <th scope="col">Subject</th>
                        <th scope="col">Conducted</th>
                        <th scope="col">Attended</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">As on</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {student.subjects.map((subject) => {
                        const low = alertMap.has(subjectKey(subject));

                        return (
                          <tr
                            key={subjectKey(subject)}
                            className={low ? "attendance-row-low" : undefined}
                          >
                            <td>{subject.subject_code}</td>
                            <td>{subject.subject_name}</td>
                            <td>{subject.classes_conducted}</td>
                            <td>{subject.classes_attended}</td>
                            <td>{formatPercent(subject.attendance_percentage)}</td>
                            <td>{formatDate(subject.attendance_as_on_date)}</td>
                            <td>
                              {low ? (
                                <span className="badge badge-invalid">
                                  Below 75%
                                </span>
                              ) : subject.attendance_percentage === null ||
                                subject.attendance_percentage === undefined ? (
                                <span className="badge badge-warning">
                                  No percentage
                                </span>
                              ) : (
                                <span className="badge badge-valid">OK</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ProctorAttendancePage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });
  const [groupsReload, setGroupsReload] = useState(0);

  const [selectedGroupId, setSelectedGroupId] = useState(null);

  const [request, setRequest] = useState(null);
  const [attendanceState, setAttendanceState] = useState({
    status: "idle",
    rows: [],
    alerts: [],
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

  // Attendance: fetched for the requested group and semester. The cleanup
  // flag drops late responses after the selection changes.
  useEffect(() => {
    if (!request) {
      return undefined;
    }

    let ignore = false;

    async function loadAttendance() {
      try {
        const response = await getProctorGroupAttendance(
          request.groupId,
          request.semester
        );
        const data = response.data;

        if (
          !data ||
          !Array.isArray(data.attendance) ||
          !Array.isArray(data.alerts)
        ) {
          throw new Error("Unexpected attendance response.");
        }

        if (!ignore) {
          setAttendanceState({
            status: "ready",
            rows: data.attendance,
            alerts: data.alerts,
            message: "",
          });
        }
      } catch (requestError) {
        if (!ignore) {
          setAttendanceState({
            status: "error",
            rows: [],
            alerts: [],
            message: getErrorMessage(
              requestError,
              "Unable to load attendance for this group and semester."
            ),
          });
        }
      }
    }

    loadAttendance();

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
    setAttendanceState({ status: "idle", rows: [], alerts: [], message: "" });
  }

  function startRequest(groupId, semester) {
    setRequest({ groupId, semester });
    setAttendanceState({ status: "loading", rows: [], alerts: [], message: "" });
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

  function handleRetryAttendance() {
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
              attendance cannot be shown. Please contact an administrator.
            </p>
          </div>
        </section>
      ) : null}

      {attendanceState.status === "loading" ? (
        <section className="panel">
          <div className="proctor-state" role="status">
            <p>Loading attendance...</p>
          </div>
        </section>
      ) : null}

      {attendanceState.status === "error" ? (
        <section className="panel">
          <h2>Attendance</h2>
          <div className="proctor-state">
            <p className="form-error">{attendanceState.message}</p>
            <button
              type="button"
              className="button"
              onClick={handleRetryAttendance}
            >
              Try again
            </button>
          </div>
        </section>
      ) : null}

      {attendanceState.status === "ready" && requestGroup ? (
        <AttendanceResults
          group={requestGroup}
          semester={request.semester}
          rows={attendanceState.rows}
          alerts={attendanceState.alerts}
        />
      ) : null}
    </div>
  );
}

export default ProctorAttendancePage;