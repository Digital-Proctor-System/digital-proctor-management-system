
import { useEffect, useMemo, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getEligibleSemesterStudents,
  submitBulkSemesterProgression,
} from "../../api/semesterProgressionApi";

const OUTCOMES = [
  { value: "promoted", label: "Promoted" },
  {
    value: "promoted_with_backlog",
    label: "Promoted with Backlog",
  },
  { value: "repeating", label: "Repeating" },
];

function decisionKey(groupId, semesterNumber, intakeStudentId) {
  return `${groupId}:${semesterNumber}:${intakeStudentId}`;
}

function ProctorSemesterUpdatePanel({
  groups,
  onProgressionApplied,
}) {
  const [selectedGroupId, setSelectedGroupId] = useState(
    String(groups[0]?.groupId ?? "")
  );

  const [loadState, setLoadState] = useState({
    status: "loading",
    entries: [],
    message: "",
  });

  const [decisions, setDecisions] = useState({});
  const [reload, setReload] = useState(0);

  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({
    type: "",
    message: "",
  });

  const targetGroups = useMemo(
    () =>
      groups.filter(
        (group) =>
          String(group.groupId) === String(selectedGroupId)
      ),
    [groups, selectedGroupId]
  );

  // Fetch eligible students for the selected group and semester combinations.
  useEffect(() => {
    let ignore = false;

    async function loadEligibleStudents() {
      setLoadState({
        status: "loading",
        entries: [],
        message: "",
      });

      setDecisions({});
      setReviewing(false);
      setFeedback({ type: "", message: "" });

      if (targetGroups.length === 0) {
        setLoadState({
          status: "ready",
          entries: [],
          message: "",
        });
        return;
      }

      try {
        const requests = targetGroups.flatMap((group) => {
          const existingSemesters = Array.isArray(
            group.currentSemesters
          )
            ? group.currentSemesters
                .map(Number)
                .filter(
                  (semester) =>
                    Number.isInteger(semester) &&
                    semester >= 3 &&
                    semester <= 8
                )
            : [];

          // Include Semester 3 so students without an initialized
          // progression record are initialized by the backend.
          const semesters = [
            ...new Set([3, ...existingSemesters]),
          ];

          return semesters.map(async (semesterNumber) => {
            const response = await getEligibleSemesterStudents(
              group.groupId,
              semesterNumber
            );

            const students = response.data?.data;

            if (!Array.isArray(students)) {
              throw new Error(
                "Unexpected eligible student response."
              );
            }

            return {
              groupId: group.groupId,
              groupName: group.groupName,
              academicYear: group.academicYear,
              section: group.section,
              semesterNumber,
              students: students.map((student) => ({
                intakeStudentId:
                  student.intake_student_id ??
                  student.intakeStudentId,
                studentId:
                  student.student_id ?? student.studentId,
                usn: student.usn,
                fullName:
                  student.full_name ??
                  student.fullName ??
                  null,
              })),
            };
          });
        });

        const entries = await Promise.all(requests);

        if (ignore) {
          return;
        }

        const initialDecisions = {};

        for (const entry of entries) {
          for (const student of entry.students) {
            const key = decisionKey(
              entry.groupId,
              entry.semesterNumber,
              student.intakeStudentId
            );

            initialDecisions[key] = {
              selected: false,
              proposedOutcome:
                entry.semesterNumber === 8
                  ? "repeating"
                  : "promoted",
              proctorRemarks: "",
            };
          }
        }

        setDecisions(initialDecisions);

        setLoadState({
          status: "ready",
          entries,
          message: "",
        });
      } catch (error) {
        if (!ignore) {
          setLoadState({
            status: "error",
            entries: [],
            message: getErrorMessage(
              error,
              "Unable to load eligible students for semester progression."
            ),
          });
        }
      }
    }

    loadEligibleStudents();

    return () => {
      ignore = true;
    };
  }, [targetGroups, reload]);

  function updateDecision(key, changes) {
    setDecisions((current) => ({
      ...current,
      [key]: {
        ...current[key],
        ...changes,
      },
    }));
  }

  function handleSelectAllStudents(checked) {
    setDecisions((current) => {
      const updated = { ...current };

      for (const entry of loadState.entries) {
        for (const student of entry.students) {
          const key = decisionKey(
            entry.groupId,
            entry.semesterNumber,
            student.intakeStudentId
          );

          if (updated[key]) {
            updated[key] = {
              ...updated[key],
              selected: checked,
            };
          }
        }
      }

      return updated;
    });

    setReviewing(false);
    setFeedback({ type: "", message: "" });
  }

  const selectedCount = Object.values(decisions).filter(
    (decision) => decision.selected
  ).length;

  const selectedRows = loadState.entries.flatMap((entry) =>
    entry.students
      .filter((student) => {
        const key = decisionKey(
          entry.groupId,
          entry.semesterNumber,
          student.intakeStudentId
        );

        return decisions[key]?.selected;
      })
      .map((student) => ({
        ...student,
        groupId: entry.groupId,
        groupName: entry.groupName,
        academicYear: entry.academicYear,
        semesterNumber: entry.semesterNumber,
        decision:
          decisions[
            decisionKey(
              entry.groupId,
              entry.semesterNumber,
              student.intakeStudentId
            )
          ],
      }))
  );

  function handleRetry() {
    setReviewing(false);
    setReload((count) => count + 1);
  }

  function handleReview() {
    if (selectedCount === 0) {
      setFeedback({
        type: "error",
        message: "Select at least one student to process.",
      });
      return;
    }

    setFeedback({ type: "", message: "" });
    setReviewing(true);
  }

  async function handleSubmit() {
    const groupedSubmissions = new Map();

    for (const student of selectedRows) {
      const key = `${student.groupId}:${student.semesterNumber}`;

      if (!groupedSubmissions.has(key)) {
        groupedSubmissions.set(key, {
          groupId: student.groupId,
          semesterNumber: student.semesterNumber,
          decisions: [],
        });
      }

      groupedSubmissions.get(key).decisions.push({
        intakeStudentId: student.intakeStudentId,
        proposedOutcome: student.decision.proposedOutcome,
        proctorRemarks: student.decision.proctorRemarks.trim(),
      });
    }

    const submissions = Array.from(
      groupedSubmissions.values()
    );

    try {
      setSubmitting(true);
      setFeedback({ type: "", message: "" });

      const response =
        await submitBulkSemesterProgression(submissions);

      const result = response.data?.data;

      setFeedback({
        type: "success",
        message:
          `${result?.totalProcessedStudents ?? selectedCount} student(s) ` +
          "processed successfully. Semester progression has been applied.",
      });

      setReviewing(false);

      // Refresh group semester information and eligible students.
      onProgressionApplied?.();
      setReload((count) => count + 1);
    } catch (error) {
      setFeedback({
        type: "error",
        message: getErrorMessage(
          error,
          "Unable to submit semester progression."
        ),
      });
    } finally {
      setSubmitting(false);
    }
  }

  const visibleEntries = loadState.entries.filter(
    (entry) => entry.students.length > 0
  );

  const totalEligibleStudents = loadState.entries.reduce(
    (total, entry) => total + entry.students.length,
    0
  );

  const allStudentsSelected =
    totalEligibleStudents > 0 &&
    selectedCount === totalEligibleStudents;

  return (
    <section className="panel proctor-semester-panel">
      <h2>Update Semester</h2>

      <p className="proctor-semester-intro">
        Review your students' semester progression and record
        individual outcomes. Students not selected will remain
        in their current semester.
      </p>

      <div className="proctor-semester-controls">
        <div className="proctor-semester-control">
          <label htmlFor="semester-update-group">
            Select Group
          </label>

          <select
            id="semester-update-group"
            value={selectedGroupId}
            onChange={(event) => {
              setSelectedGroupId(event.target.value);
              setReviewing(false);
            }}
            disabled={submitting}
          >
            {groups.map((group) => (
              <option
                key={group.groupId}
                value={String(group.groupId)}
              >
                {group.groupName} — {group.academicYear}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback.message ? (
        <p
          className={`proctor-semester-message ${feedback.type}`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      ) : null}

      {loadState.status === "loading" ? (
        <div className="proctor-state" role="status">
          Loading eligible students...
        </div>
      ) : null}

      {loadState.status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{loadState.message}</p>

          <button
            type="button"
            className="button"
            onClick={handleRetry}
          >
            Try again
          </button>
        </div>
      ) : null}

      {loadState.status === "ready" &&
      visibleEntries.length === 0 ? (
        <div className="proctor-semester-empty">
          No students are currently eligible for semester progression
          in this selection.
        </div>
      ) : null}

      {loadState.status === "ready" &&
      visibleEntries.length > 0 &&
      !reviewing ? (
        <>
          <div className="proctor-semester-review-summary">
            <p>
              <strong>{totalEligibleStudents}</strong> eligible
              student(s)
            </p>
            <p>
              <strong>{selectedCount}</strong> selected for processing
            </p>
          </div>

          <label className="proctor-semester-select-all">
            <input
              type="checkbox"
              checked={allStudentsSelected}
              onChange={(event) =>
                handleSelectAllStudents(event.target.checked)
              }
              disabled={submitting}
            />

            <span>
              Select All Eligible Students ({totalEligibleStudents})
            </span>
          </label>

          <div className="proctor-semester-groups">
            {visibleEntries.map((entry) => (
              <div
                className="proctor-semester-group-block"
                key={`${entry.groupId}-${entry.semesterNumber}`}
              >
                <div className="proctor-semester-group-heading">
                  <div>
                    <h3>
                      {entry.groupName} — Semester{" "}
                      {entry.semesterNumber}
                    </h3>
                    <p>
                      {entry.academicYear} · Section{" "}
                      {entry.section || "Not available"}
                    </p>
                  </div>

                  <span className="proctor-semester-student-count">
                    {entry.students.length} eligible
                  </span>
                </div>

                <div className="proctor-semester-table-wrap">
                  <table className="proctor-semester-table">
                    <thead>
                      <tr>
                        <th>Process</th>
                        <th>USN</th>
                        <th>Student Name</th>
                        <th>Outcome</th>
                        <th>Proctor Remarks</th>
                      </tr>
                    </thead>

                    <tbody>
                      {entry.students.map((student) => {
                        const key = decisionKey(
                          entry.groupId,
                          entry.semesterNumber,
                          student.intakeStudentId
                        );

                        const decision = decisions[key];
                        const selected =
                          decision?.selected === true;

                        const availableOutcomes =
                          entry.semesterNumber === 8
                            ? OUTCOMES.filter(
                                (outcome) =>
                                  outcome.value === "repeating"
                              )
                            : OUTCOMES;

                        return (
                          <tr key={student.intakeStudentId}>
                            <td>
                              <input
                                type="checkbox"
                                checked={selected}
                                disabled={submitting}
                                aria-label={`Process ${student.usn}`}
                                onChange={(event) =>
                                  updateDecision(key, {
                                    selected: event.target.checked,
                                  })
                                }
                              />
                            </td>

                            <td>{student.usn}</td>

                            <td>
                              {student.fullName ||
                                "Name not available"}
                            </td>

                            <td>
                              <select
                                value={
                                  decision?.proposedOutcome || ""
                                }
                                disabled={!selected || submitting}
                                onChange={(event) =>
                                  updateDecision(key, {
                                    proposedOutcome:
                                      event.target.value,
                                  })
                                }
                              >
                                {availableOutcomes.map((outcome) => (
                                  <option
                                    key={outcome.value}
                                    value={outcome.value}
                                  >
                                    {outcome.label}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td>
                              <input
                                className="proctor-semester-remarks"
                                type="text"
                                maxLength={500}
                                placeholder="Optional remarks"
                                value={
                                  decision?.proctorRemarks || ""
                                }
                                disabled={!selected || submitting}
                                onChange={(event) =>
                                  updateDecision(key, {
                                    proctorRemarks:
                                      event.target.value,
                                  })
                                }
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          <div className="proctor-semester-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={selectedCount === 0 || submitting}
              onClick={handleReview}
            >
              Review Selected Outcomes ({selectedCount})
            </button>
          </div>
        </>
      ) : null}

      {reviewing ? (
        <div className="proctor-semester-review">
          <h3>Review Semester Progression</h3>

          <div className="proctor-semester-review-summary">
            <p>
              <strong>{selectedRows.length}</strong> student(s) will
              be processed.
            </p>
            <p>
              Students not selected will remain in their current
              semester.
            </p>
          </div>

          <div className="proctor-semester-table-wrap">
            <table className="proctor-semester-table">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>Semester</th>
                  <th>USN</th>
                  <th>Student</th>
                  <th>Outcome</th>
                  <th>Remarks</th>
                </tr>
              </thead>

              <tbody>
                {selectedRows.map((student) => (
                  <tr
                    key={decisionKey(
                      student.groupId,
                      student.semesterNumber,
                      student.intakeStudentId
                    )}
                  >
                    <td>{student.groupName}</td>
                    <td>{student.semesterNumber}</td>
                    <td>{student.usn}</td>
                    <td>
                      {student.fullName || "Not available"}
                    </td>
                    <td>
                      {OUTCOMES.find(
                        (outcome) =>
                          outcome.value ===
                          student.decision.proposedOutcome
                      )?.label ||
                        student.decision.proposedOutcome}
                    </td>
                    <td>
                      {student.decision.proctorRemarks || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="proctor-semester-actions">
            <button
              type="button"
              className="button"
              onClick={() => setReviewing(false)}
              disabled={submitting}
            >
              Back to Editing
            </button>

            <button
              type="button"
              className="button button-primary"
              onClick={handleSubmit}
              disabled={submitting || selectedCount === 0}
            >
              {submitting ? "Applying..." : "Confirm and Apply"}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default ProctorSemesterUpdatePanel;
