import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  closeProctorSurvey,
  getProctorGroups,
  getProctorStudentSurveyAnswers,
  getProctorSurveySessions,
  getProctorSurveySubmissions,
  openProctorSurvey,
  saveProctorStudentSurveyFeedback,
} from "../../api/proctorApi";
import "./ProctorDashboard.css";
import "./ProctorSurveysPage.css";

// The four independent survey stages, in the backend's order.
const STAGES = [
  { value: "beginning", label: "Beginning" },
  { value: "after_internal_1", label: "After Internal 1" },
  { value: "after_internal_2", label: "After Internal 2" },
  { value: "after_internal_3", label: "After Internal 3" },
];

const KNOWN_STAGES = STAGES.map((stage) => stage.value);

// The backend sets currentSemester only when it is unambiguous.
function hasCurrentSemester(group) {
  return group.currentSemester !== null && group.currentSemester !== undefined;
}

// Surveys apply to semesters 3 to 8 only.
function semesterInSurveyRange(semester) {
  const number = Number(semester);

  return Number.isInteger(number) && number >= 3 && number <= 8;
}

function plainText(value) {
  return String(value).trim().replace(/_/g, " ");
}

// MySQL booleans arrive as 0 or 1.
function isOpenValue(value) {
  return value === true || Number(value) === 1;
}

function hasSessionId(session) {
  return (
    session.survey_session_id !== null && session.survey_session_id !== undefined
  );
}

function formatDateTime(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// One entry per stage card. A stage with no active template still gets a card.
function buildStageEntries(sessions) {
  const entries = [];

  for (const stage of STAGES) {
    const matches = sessions.filter(
      (session) => session.survey_stage === stage.value
    );

    if (matches.length === 0) {
      entries.push({ key: `missing-${stage.value}`, stage, session: null });
    } else {
      for (const session of matches) {
        entries.push({
          key: `template-${session.survey_template_id}`,
          stage,
          session,
        });
      }
    }
  }

  for (const session of sessions) {
    if (!KNOWN_STAGES.includes(session.survey_stage)) {
      entries.push({
        key: `template-${session.survey_template_id}`,
        stage: {
          value: session.survey_stage,
          label: plainText(session.survey_stage ?? "Unknown stage"),
        },
        session,
      });
    }
  }

  return entries;
}

function stageLabelFor(stageValue) {
  const known = STAGES.find((stage) => stage.value === stageValue);

  return known ? known.label : plainText(stageValue ?? "Survey");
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

function StageCard({
  entry,
  groupName,
  busy,
  confirming,
  message,
  selected,
  onAskConfirm,
  onCancelConfirm,
  onConfirm,
  onViewSubmissions,
}) {
  const { stage, session } = entry;

  // No active template exists for this stage, so there is nothing to open.
  if (!session) {
    return (
      <article className="survey-stage-card">
        <div className="survey-stage-header">
          <span className="survey-stage-name">{stage.label}</span>
          <span className="badge badge-warning">No template</span>
        </div>
        <p className="survey-stage-note">
          No active survey template exists for this stage, so it cannot be
          opened.
        </p>
      </article>
    );
  }

  const hasSession = hasSessionId(session);
  const open = hasSession && isOpenValue(session.is_open);
  const action = open ? "close" : "open";
  const openLabel = hasSession ? "Reopen survey" : "Open survey";

  let statusBadge = <span className="badge badge-warning">Not opened yet</span>;

  if (open) {
    statusBadge = <span className="badge badge-valid">Open</span>;
  } else if (hasSession) {
    statusBadge = <span className="badge survey-badge-closed">Closed</span>;
  }

  return (
    <article
      className={
        selected ? "survey-stage-card survey-stage-selected" : "survey-stage-card"
      }
    >
      <div className="survey-stage-header">
        <span className="survey-stage-name">{stage.label}</span>
        {statusBadge}
      </div>

      <p className="survey-stage-title">{session.title}</p>

      {hasSession ? (
        <dl className="survey-stage-info">
          {session.opened_at ? (
            <div>
              <dt>Opened</dt>
              <dd>{formatDateTime(session.opened_at)}</dd>
            </div>
          ) : null}
          {session.closed_at ? (
            <div>
              <dt>Closed</dt>
              <dd>{formatDateTime(session.closed_at)}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="survey-stage-note">
          This survey has not been opened for this group yet.
        </p>
      )}

      {message ? (
        <p
          className={
            message.type === "success"
              ? "form-success survey-message"
              : "form-error survey-message"
          }
          role={message.type === "success" ? "status" : "alert"}
        >
          {message.text}
        </p>
      ) : null}

      {confirming ? (
        <div className="survey-confirm">
          <p>
            {action === "open"
              ? `Students in ${groupName} will be able to submit "${session.title}". ${
                  hasSession
                    ? "Reopening clears the previous closed time. "
                    : ""
                }Open this survey?`
              : `Students in ${groupName} will no longer be able to submit "${session.title}". Close this survey?`}
          </p>
          <div className="survey-actions">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => onConfirm(session, action)}
            >
              {action === "open" ? "Yes, open" : "Yes, close"}
            </button>
            <button
              type="button"
              className="button survey-button-secondary"
              disabled={busy}
              onClick={onCancelConfirm}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="survey-actions">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => onAskConfirm(session.survey_template_id)}
          >
            {busy ? "Working..." : open ? "Close survey" : openLabel}
          </button>
          {hasSession ? (
            <button
              type="button"
              className="button survey-button-secondary"
              onClick={() => onViewSubmissions(session)}
            >
              View submissions
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
}

function StagesPanel({
  group,
  semester,
  sessionsState,
  busyMap,
  confirmTemplateId,
  messages,
  selectedSessionId,
  onRetry,
  onAskConfirm,
  onCancelConfirm,
  onConfirm,
  onViewSubmissions,
}) {
  const { status, sessions, message } = sessionsState;

  return (
    <section className="panel">
      <h2>
        {group.groupName} - Semester {semester} surveys
      </h2>
      <p className="survey-intro">
        Each stage is opened and closed on its own. Changing one stage does not
        affect the others.
      </p>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading survey stages...</p>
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

      {status === "ready" && sessions.length === 0 ? (
        <div className="proctor-state">
          <p>
            No active survey templates were found for Semester {semester}, so
            there is nothing to open yet.
          </p>
        </div>
      ) : null}

      {status === "ready" && sessions.length > 0 ? (
        <div className="survey-stage-grid">
          {buildStageEntries(sessions).map((entry) => {
            const templateId = entry.session?.survey_template_id;

            return (
              <StageCard
                key={entry.key}
                entry={entry}
                groupName={group.groupName}
                busy={Boolean(busyMap[templateId])}
                confirming={
                  templateId !== undefined && confirmTemplateId === templateId
                }
                message={messages[templateId] || null}
                selected={
                  entry.session !== null &&
                  hasSessionId(entry.session) &&
                  entry.session.survey_session_id === selectedSessionId
                }
                onAskConfirm={onAskConfirm}
                onCancelConfirm={onCancelConfirm}
                onConfirm={onConfirm}
                onViewSubmissions={onViewSubmissions}
              />
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function SubmissionsPanel({
  stageLabel,
  title,
  state,
  activeIntakeStudentId,
  onRefresh,
  onViewResponses,
  onGiveFeedback,
}) {
  const { status, students, message } = state;
  const submittedCount = students.filter(
    (student) => student.submitted === true
  ).length;
  const pendingCount = students.length - submittedCount;

  return (
    <section className="panel" aria-live="polite">
      <h2>Submissions - {stageLabel}</h2>
      <p className="survey-intro">{title}</p>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading submissions...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
          <button type="button" className="button" onClick={onRefresh}>
            Try again
          </button>
        </div>
      ) : null}

      {status === "ready" && students.length === 0 ? (
        <div className="proctor-state">
          <p>There are no active students in this group.</p>
        </div>
      ) : null}

      {status === "ready" && students.length > 0 ? (
        <>
          <div className="stat-grid survey-summary">
            <div className="stat-card">
              <strong>{students.length}</strong>
              <span>Students</span>
            </div>
            <div className="stat-card">
              <strong>{submittedCount}</strong>
              <span>Submitted</span>
            </div>
            <div className="stat-card">
              <strong>{pendingCount}</strong>
              <span>Pending</span>
            </div>
          </div>

          <div className="survey-toolbar">
            <button
              type="button"
              className="button survey-button-secondary"
              onClick={onRefresh}
            >
              Refresh
            </button>
          </div>

          <div className="table-wrap">
            <table
              className="data-table"
              aria-label={`${stageLabel} survey submissions`}
            >
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">USN</th>
                  <th scope="col">Name</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Submitted on</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={student.intakeStudentId}>
                    <td>{index + 1}</td>
                    <td>{student.usn}</td>
                    <td>{student.fullName || "Name not available"}</td>
                    <td>
                      {student.submitted === true ? (
                        <span className="badge badge-valid">Yes</span>
                      ) : (
                        <span className="badge badge-warning">No</span>
                      )}
                    </td>
                    <td>
                      {student.submitted === true && student.submittedAt
                        ? formatDateTime(student.submittedAt)
                        : "-"}
                    </td>
                    <td>
                        {student.submitted === true ? (
                            <div className="survey-row-actions">
                            <button
                                type="button"
                                className="button survey-table-action"
                                onClick={() => onViewResponses(student)}
                            >
                                View responses
                            </button>

                            <button
                                type="button"
                                className="button survey-button-secondary survey-table-action"
                                onClick={() => onGiveFeedback(student)}
                            >
                                Give / Edit Feedback
                            </button>
                            </div>
                        ) : (
                            "-"
                        )}
                        </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

function ResponsePanel({ target, stageLabel, state, onRetry, onClose }) {
  const { status, data, message } = state;

  return (
    <div className="survey-modal-backdrop">
      <section
        className="survey-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-response-title"
      >
        <div className="survey-modal-header">
          <div>
            <h2 id="survey-response-title">
              Responses - {target.usn}
              {target.fullName ? ` - ${target.fullName}` : ""}
            </h2>
            <p className="survey-intro">{stageLabel} survey (read-only)</p>
          </div>

          <button
            type="button"
            className="button survey-button-secondary survey-modal-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {status === "loading" ? (
          <div className="proctor-state" role="status">
            <p>Loading responses...</p>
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

        {status === "ready" && data ? (
          <>
            {data.submittedAt ? (
              <p className="survey-intro">
                Submitted on {formatDateTime(data.submittedAt)}
              </p>
            ) : null}

            {data.answers.length === 0 ? (
              <div className="proctor-state">
                <p>No answers were recorded for this submission.</p>
              </div>
            ) : (
              <ol className="survey-answer-list">
                {data.answers.map((answer) => (
                  <li key={answer.surveyQuestionId}>
                    <span className="survey-question">
                      {answer.questionText}
                    </span>
                    {answer.answerText !== null &&
                    answer.answerText !== undefined &&
                    String(answer.answerText).trim() !== "" ? (
                      <span className="survey-answer">
                        {String(answer.answerText)}
                      </span>
                    ) : (
                      <span className="survey-answer-empty">
                        No answer given
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : null}
      </section>
    </div>
  );
}

function FeedbackModal({
  target,
  stageLabel,
  state,
  saving,
  onChange,
  onSave,
  onRetry,
  onClose,
}) {
  return (
    <div className="survey-modal-backdrop">
      <section
        className="survey-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-feedback-title"
      >
        <div className="survey-modal-header">
          <div>
            <h2 id="survey-feedback-title">
              Feedback - {target.usn}
              {target.fullName ? ` - ${target.fullName}` : ""}
            </h2>
            <p className="survey-intro">{stageLabel} survey</p>
          </div>

          <button
            type="button"
            className="button survey-button-secondary survey-modal-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {state.status === "loading" ? (
          <div className="proctor-state" role="status">
            <p>Loading existing feedback...</p>
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="proctor-state">
            <p className="form-error">{state.message}</p>
            <button type="button" className="button" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : null}

        {state.status === "ready" ? (
          <>
            <div className="survey-feedback-field">
              <label htmlFor="proctor-survey-feedback">
                Proctor feedback
              </label>
              <textarea
                id="proctor-survey-feedback"
                value={state.value}
                onChange={(event) => onChange(event.target.value)}
                disabled={saving}
                placeholder="Enter your feedback for this student..."
              />
            </div>

            {state.saveMessage ? (
              <p className="form-success" role="status">
                {state.saveMessage}
              </p>
            ) : null}

            {state.saveError ? (
              <p className="form-error" role="alert">
                {state.saveError}
              </p>
            ) : null}

            <div className="survey-feedback-actions">
              <button
                type="button"
                className="button"
                onClick={onSave}
                disabled={saving || !state.value.trim()}
              >
                {saving ? "Saving..." : "Save Feedback"}
              </button>

              <button
                type="button"
                className="button survey-button-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

function ProctorSurveysPage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });
  const [groupsReload, setGroupsReload] = useState(0);
  const [selectedGroupId, setSelectedGroupId] = useState(null);

  // Survey sessions for the selected group and its current semester.
  const [sessionsRequest, setSessionsRequest] = useState(null);
  const [sessionsState, setSessionsState] = useState({
    status: "idle",
    sessions: [],
    message: "",
  });
  const [sessionsReload, setSessionsReload] = useState(0);

  // Open/close controls, tracked per template so stages stay independent.
  const [busyMap, setBusyMap] = useState({});
  const [confirmTemplateId, setConfirmTemplateId] = useState(null);
  const [messages, setMessages] = useState({});
  const activeGroupRef = useRef(null);

  // Submission monitoring and individual responses.
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [submissionsState, setSubmissionsState] = useState({
    status: "idle",
    students: [],
    message: "",
  });
  const [submissionsReload, setSubmissionsReload] = useState(0);
  const [responseTarget, setResponseTarget] = useState(null);
  const [responseState, setResponseState] = useState({
    status: "idle",
    data: null,
    message: "",
  });
  const [responseReload, setResponseReload] = useState(0);

  // Proctor feedback for an individual student's submitted survey.
    const [feedbackTarget, setFeedbackTarget] = useState(null);
    const [feedbackState, setFeedbackState] = useState({
    status: "idle",
    value: "",
    message: "",
    saveMessage: "",
    saveError: "",
    });
    const [feedbackReload, setFeedbackReload] = useState(0);
    const [feedbackSaving, setFeedbackSaving] = useState(false);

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

  // Sessions: read-only. Also re-run after every successful open or close.
  useEffect(() => {
    if (!sessionsRequest) {
      return undefined;
    }

    let ignore = false;

    async function loadSessions() {
      try {
        const response = await getProctorSurveySessions(
          sessionsRequest.groupId,
          sessionsRequest.semester
        );
        const sessions = response.data?.sessions;

        if (!Array.isArray(sessions)) {
          throw new Error("Unexpected survey sessions response.");
        }

        if (!ignore) {
          setSessionsState({ status: "ready", sessions, message: "" });
        }
      } catch (requestError) {
        if (!ignore) {
          setSessionsState({
            status: "error",
            sessions: [],
            message: getErrorMessage(
              requestError,
              "Unable to load the survey stages for this group."
            ),
          });
        }
      }
    }

    loadSessions();

    return () => {
      ignore = true;
    };
  }, [sessionsRequest, sessionsReload]);

  // Submissions for the stage the Proctor chose to monitor. Read-only.
  useEffect(() => {
    if (selectedGroupId === null || selectedSessionId === null) {
      return undefined;
    }

    let ignore = false;

    async function loadSubmissions() {
      try {
        const response = await getProctorSurveySubmissions(
          selectedGroupId,
          selectedSessionId
        );
        const students = response.data?.students;

        if (!Array.isArray(students)) {
          throw new Error("Unexpected submissions response.");
        }

        if (!ignore) {
          setSubmissionsState({ status: "ready", students, message: "" });
        }
      } catch (requestError) {
        if (!ignore) {
          setSubmissionsState({
            status: "error",
            students: [],
            message: getErrorMessage(
              requestError,
              "Unable to load survey submissions."
            ),
          });
        }
      }
    }

    loadSubmissions();

    return () => {
      ignore = true;
    };
  }, [selectedGroupId, selectedSessionId, submissionsReload]);

  // One student's submitted answers (mounted, group-checked backend route).
  useEffect(() => {
    if (
      selectedGroupId === null ||
      selectedSessionId === null ||
      responseTarget === null
    ) {
      return undefined;
    }

    let ignore = false;

    async function loadResponses() {
      try {
        const response = await getProctorStudentSurveyAnswers(
          selectedGroupId,
          selectedSessionId,
          responseTarget.intakeStudentId
        );
        const data = response.data;

        if (!data || !Array.isArray(data.answers)) {
          throw new Error("Unexpected survey answers response.");
        }

        if (!ignore) {
          setResponseState({ status: "ready", data, message: "" });
        }
      } catch (requestError) {
        if (!ignore) {
          setResponseState({
            status: "error",
            data: null,
            message: getErrorMessage(
              requestError,
              "Unable to load this student's responses."
            ),
          });
        }
      }
    }

    loadResponses();

    return () => {
      ignore = true;
    };
  }, [selectedGroupId, selectedSessionId, responseTarget, responseReload]);

  // Load existing Proctor feedback for the selected student's survey.
    useEffect(() => {
    if (
        selectedGroupId === null ||
        selectedSessionId === null ||
        feedbackTarget === null
    ) {
        return undefined;
    }

    let ignore = false;

    async function loadFeedback() {
        try {
        const response = await getProctorStudentSurveyAnswers(
            selectedGroupId,
            selectedSessionId,
            feedbackTarget.intakeStudentId
        );

        const data = response.data;

        if (!data || !Array.isArray(data.answers)) {
            throw new Error("Unexpected survey answers response.");
        }

        if (!ignore) {
            setFeedbackState({
            status: "ready",
            value:
                typeof data.proctorFeedback === "string"
                ? data.proctorFeedback
                : "",
            message: "",
            saveMessage: "",
            saveError: "",
            });
        }
        } catch (requestError) {
        if (!ignore) {
            setFeedbackState({
            status: "error",
            value: "",
            message: getErrorMessage(
                requestError,
                "Unable to load existing Proctor feedback."
            ),
            saveMessage: "",
            saveError: "",
            });
        }
        }
    }

    loadFeedback();

    return () => {
        ignore = true;
    };
    }, [selectedGroupId, selectedSessionId, feedbackTarget, feedbackReload]);

  const selectedGroup =
    groupsState.groups.find((group) => group.groupId === selectedGroupId) ||
    null;

  const semesterUnknown =
    selectedGroup !== null && !hasCurrentSemester(selectedGroup);
  const semesterOutOfRange =
    selectedGroup !== null &&
    hasCurrentSemester(selectedGroup) &&
    !semesterInSurveyRange(selectedGroup.currentSemester);

  function resetMonitoring() {
    setSelectedSessionId(null);
    setSubmissionsState({ status: "idle", students: [], message: "" });
    setResponseTarget(null);
    setResponseState({ status: "idle", data: null, message: "" });
  }

  function resetAll() {
    setSessionsRequest(null);
    setSessionsState({ status: "idle", sessions: [], message: "" });
    setBusyMap({});
    setConfirmTemplateId(null);
    setMessages({});
    resetMonitoring();
  }

  function handleSelectGroup(group) {
    if (group.groupId === selectedGroupId) {
      return;
    }

    activeGroupRef.current = group.groupId;
    setSelectedGroupId(group.groupId);
    resetAll();

    // Use only the backend's unambiguous currentSemester. Never guess.
    if (
      hasCurrentSemester(group) &&
      semesterInSurveyRange(group.currentSemester)
    ) {
      setSessionsRequest({
        groupId: group.groupId,
        semester: Number(group.currentSemester),
      });
      setSessionsState({ status: "loading", sessions: [], message: "" });
    }
  }

  function handleRetrySessions() {
    setSessionsState({ status: "loading", sessions: [], message: "" });
    setSessionsReload((count) => count + 1);
  }

  function handleRetryGroups() {
    activeGroupRef.current = null;
    setSelectedGroupId(null);
    resetAll();
    setGroupsState({ status: "loading", groups: [], message: "" });
    setGroupsReload((count) => count + 1);
  }

  function handleAskConfirm(templateId) {
    setConfirmTemplateId(templateId);
  }

  function handleCancelConfirm() {
    setConfirmTemplateId(null);
  }

  // The only place that changes server data. It runs only after the
  // Proctor presses the confirmation button. Status shown afterwards always
  // comes from a fresh sessions request, never from local assumptions.
  async function handleConfirm(session, action) {
    if (!sessionsRequest) {
      return;
    }

    const groupId = sessionsRequest.groupId;
    const templateId = session.survey_template_id;

    setConfirmTemplateId(null);
    setBusyMap((previous) => ({ ...previous, [templateId]: true }));
    setMessages((previous) => ({ ...previous, [templateId]: null }));

    try {
      const response =
        action === "open"
          ? await openProctorSurvey(groupId, templateId)
          : await closeProctorSurvey(groupId, templateId);

      if (activeGroupRef.current !== groupId) {
        return;
      }

      setMessages((previous) => ({
        ...previous,
        [templateId]: {
          type: "success",
          text:
            response.data?.message ||
            (action === "open"
              ? "Survey opened successfully."
              : "Survey closed successfully."),
        },
      }));

      // Refresh from the server so the card shows the real status.
      setSessionsReload((count) => count + 1);
    } catch (requestError) {
      if (activeGroupRef.current !== groupId) {
        return;
      }

      setMessages((previous) => ({
        ...previous,
        [templateId]: {
          type: "error",
          text: getErrorMessage(
            requestError,
            action === "open"
              ? "Unable to open this survey."
              : "Unable to close this survey."
          ),
        },
      }));
    } finally {
      if (activeGroupRef.current === groupId) {
        setBusyMap((previous) => ({ ...previous, [templateId]: false }));
      }
    }
  }

  function handleViewSubmissions(session) {
    setSelectedSessionId(session.survey_session_id);
    setSubmissionsState({ status: "loading", students: [], message: "" });
    setSubmissionsReload((count) => count + 1);
    setResponseTarget(null);
    setResponseState({ status: "idle", data: null, message: "" });
  }

  function handleRefreshSubmissions() {
    setSubmissionsState({ status: "loading", students: [], message: "" });
    setSubmissionsReload((count) => count + 1);
  }

  function handleViewResponses(student) {
    setResponseTarget({
      intakeStudentId: student.intakeStudentId,
      usn: student.usn,
      fullName: student.fullName,
    });
    setResponseState({ status: "loading", data: null, message: "" });
    setResponseReload((count) => count + 1);
  }

  function handleRetryResponses() {
    setResponseState({ status: "loading", data: null, message: "" });
    setResponseReload((count) => count + 1);
  }

  function handleCloseResponses() {
    setResponseTarget(null);
    setResponseState({ status: "idle", data: null, message: "" });
  }

  function handleGiveFeedback(student) {
    // Close the response view if it was previously open.
    setResponseTarget(null);
    setResponseState({ status: "idle", data: null, message: "" });

    setFeedbackTarget({
        intakeStudentId: student.intakeStudentId,
        usn: student.usn,
        fullName: student.fullName,
    });

    setFeedbackState({
        status: "loading",
        value: "",
        message: "",
        saveMessage: "",
        saveError: "",
    });

    setFeedbackReload((count) => count + 1);
    }

    function handleRetryFeedback() {
    setFeedbackState({
        status: "loading",
        value: "",
        message: "",
        saveMessage: "",
        saveError: "",
    });

    setFeedbackReload((count) => count + 1);
    }

    function handleCloseFeedback() {
    setFeedbackTarget(null);
    setFeedbackState({
        status: "idle",
        value: "",
        message: "",
        saveMessage: "",
        saveError: "",
    });
    }

    async function handleSaveFeedback() {
    if (
        selectedGroupId === null ||
        selectedSessionId === null ||
        feedbackTarget === null
    ) {
        return;
    }

    const feedback = feedbackState.value.trim();

    if (!feedback) {
        setFeedbackState((previous) => ({
        ...previous,
        saveError: "Please enter feedback before saving.",
        saveMessage: "",
        }));
        return;
    }

    setFeedbackSaving(true);
    setFeedbackState((previous) => ({
        ...previous,
        saveError: "",
        saveMessage: "",
    }));

    try {
        const response = await saveProctorStudentSurveyFeedback(
        selectedGroupId,
        selectedSessionId,
        feedbackTarget.intakeStudentId,
        feedback
        );

        setFeedbackState((previous) => ({
        ...previous,
        status: "ready",
        value: response.data?.proctorFeedback ?? feedback,
        saveMessage:
            response.data?.message || "Proctor feedback saved successfully.",
        saveError: "",
        }));
    } catch (requestError) {
        setFeedbackState((previous) => ({
        ...previous,
        saveMessage: "",
        saveError: getErrorMessage(
            requestError,
            "Unable to save Proctor feedback."
        ),
        }));
    } finally {
        setFeedbackSaving(false);
    }
}

  const requestGroup =
    sessionsRequest && groupsState.groups.length > 0
      ? groupsState.groups.find(
          (group) => group.groupId === sessionsRequest.groupId
        )
      : null;

  const selectedSession =
    sessionsState.status === "ready" && selectedSessionId !== null
      ? sessionsState.sessions.find(
          (session) => session.survey_session_id === selectedSessionId
        ) || null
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
              The current semester of this group cannot be determined, so its
              surveys cannot be shown. Please contact an administrator.
            </p>
          </div>
        </section>
      ) : null}

      {semesterOutOfRange ? (
        <section className="panel">
          <h2>{selectedGroup.groupName}</h2>
          <div className="proctor-state">
            <p className="form-warning">
              Surveys apply to semesters 3 to 8. This group&apos;s current
              semester is {selectedGroup.currentSemester}, so there are no
              surveys to manage.
            </p>
          </div>
        </section>
      ) : null}

      {sessionsRequest && requestGroup ? (
        <StagesPanel
          group={requestGroup}
          semester={sessionsRequest.semester}
          sessionsState={sessionsState}
          busyMap={busyMap}
          confirmTemplateId={confirmTemplateId}
          messages={messages}
          selectedSessionId={selectedSessionId}
          onRetry={handleRetrySessions}
          onAskConfirm={handleAskConfirm}
          onCancelConfirm={handleCancelConfirm}
          onConfirm={handleConfirm}
          onViewSubmissions={handleViewSubmissions}
        />
      ) : null}

      {selectedSession ? (
        <SubmissionsPanel
          stageLabel={stageLabelFor(selectedSession.survey_stage)}
          title={selectedSession.title}
          state={submissionsState}
          activeIntakeStudentId={responseTarget?.intakeStudentId ?? null}
          onRefresh={handleRefreshSubmissions}
          onViewResponses={handleViewResponses}
          onGiveFeedback={handleGiveFeedback}
        />
      ) : null}

      {selectedSession && responseTarget ? (
        <ResponsePanel
          target={responseTarget}
          stageLabel={stageLabelFor(selectedSession.survey_stage)}
          state={responseState}
          onRetry={handleRetryResponses}
          onClose={handleCloseResponses}
        />
      ) : null}

      {selectedSession && feedbackTarget ? (
        <FeedbackModal
            target={feedbackTarget}
            stageLabel={stageLabelFor(selectedSession.survey_stage)}
            state={feedbackState}
            saving={feedbackSaving}
            onChange={(value) =>
            setFeedbackState((previous) => ({
                ...previous,
                value,
                saveMessage: "",
                saveError: "",
            }))
            }
            onSave={handleSaveFeedback}
            onRetry={handleRetryFeedback}
            onClose={handleCloseFeedback}
        />
        ) : null}
    </div>
  );
}

export default ProctorSurveysPage;