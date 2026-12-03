import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorGroups,
  getProctorGroupStudents,
} from "../../api/proctorApi";
import {
  createParentInteraction,
  getStudentParentInteractions,
} from "../../api/proctorParentInteractionApi";
import "./ProctorDashboard.css";
import "./ProctorParentInteractionsPage.css";

const INTERACTION_METHODS = [
  { value: "in_person", label: "In person" },
  { value: "phone_call", label: "Phone call" },
  { value: "video_call", label: "Video call" },
  { value: "other", label: "Other" },
];

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  const text = String(value);

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const [year, month, day] = text.slice(0, 10).split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? text
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function getInteractionMethodLabel(value) {
  return (
    INTERACTION_METHODS.find((method) => method.value === value)?.label ||
    value ||
    "Not available"
  );
}

function GroupPicker({ groups, selectedGroupId, onSelect }) {
  return (
    <section className="panel">
      <h2>Select a group</h2>
      <p className="parent-interaction-help">
        Choose one of your currently assigned groups.
      </p>

      <div className="proctor-group-grid">
        {groups.map((group) => (
          <button
            key={group.groupId}
            type="button"
            className="proctor-group-card"
            aria-pressed={String(group.groupId) === selectedGroupId}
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
            </dl>
          </button>
        ))}
      </div>
    </section>
  );
}

function InteractionHistory({
  interactions,
  status,
  message,
  onRetry,
}) {
  return (
    <section className="panel">
      <div className="parent-interaction-section-heading">
        <div>
          <h2>Interaction history</h2>
          <p className="parent-interaction-help">
            Previously recorded parent/guardian interactions for this student.
          </p>
        </div>

        {status === "error" ? (
          <button
            type="button"
            className="button button-secondary"
            onClick={onRetry}
          >
            Retry
          </button>
        ) : null}
      </div>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading interaction history...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
        </div>
      ) : null}

      {status === "ready" && interactions.length === 0 ? (
        <div className="proctor-state">
          <p>No parent/guardian interactions have been recorded for this student yet.</p>
        </div>
      ) : null}

      {status === "ready" && interactions.length > 0 ? (
        <div className="parent-interaction-history">
          {interactions.map((interaction) => (
            <article
              className="parent-interaction-record"
              key={interaction.parent_interaction_id}
            >
              <div className="parent-interaction-record-header">
                <div>
                  <h3>
                    {interaction.parent_name?.trim()
                      ? interaction.parent_name
                      : "Parent/guardian"}
                  </h3>
                  <p>
                    {getInteractionMethodLabel(
                      interaction.interaction_method
                    )}
                  </p>
                </div>

                <time>
                  {formatDate(interaction.interaction_date)}
                </time>
              </div>

              {interaction.discussion_details ? (
                <div className="parent-interaction-detail">
                  <strong>Discussion details</strong>
                  <p>{interaction.discussion_details}</p>
                </div>
              ) : null}

              <div className="parent-interaction-detail">
                <strong>Parent response</strong>
                <p>{interaction.parent_response}</p>
              </div>

              <div className="parent-interaction-detail">
                <strong>Proctor remarks</strong>
                <p>{interaction.proctor_remarks}</p>
              </div>

              {interaction.follow_up_notes ? (
                <div className="parent-interaction-detail">
                  <strong>Follow-up notes</strong>
                  <p>{interaction.follow_up_notes}</p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ProctorParentInteractionsPage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });

  const [selectedGroupId, setSelectedGroupId] = useState("");

  const [studentsState, setStudentsState] = useState({
    status: "idle",
    students: [],
    message: "",
  });

  const [selectedStudentId, setSelectedStudentId] = useState("");

  const [interactionsState, setInteractionsState] = useState({
    status: "idle",
    interactions: [],
    message: "",
  });

  const [interactionDate, setInteractionDate] = useState("");
  const [interactionMethod, setInteractionMethod] = useState("in_person");
  const [parentName, setParentName] = useState("");
  const [discussionDetails, setDiscussionDetails] = useState("");
  const [parentResponse, setParentResponse] = useState("");
  const [proctorRemarks, setProctorRemarks] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedGroup = groupsState.groups.find(
    (group) => String(group.groupId) === selectedGroupId
  );

  const selectedStudent = studentsState.students.find(
    (student) =>
      String(student.intakeStudentId) === selectedStudentId
  );

  async function loadGroups() {
    setGroupsState({
      status: "loading",
      groups: [],
      message: "",
    });

    try {
      const response = await getProctorGroups();
      const groups = response.data?.data?.groups;

      if (!Array.isArray(groups)) {
        throw new Error("The assigned groups response is invalid.");
      }

      setGroupsState({
        status: "ready",
        groups,
        message: "",
      });

      if (groups.length > 0) {
        setSelectedGroupId(String(groups[0].groupId));
      } else {
        setSelectedGroupId("");
      }
    } catch (error) {
      setGroupsState({
        status: "error",
        groups: [],
        message: getErrorMessage(
          error,
          "Unable to load your assigned groups."
        ),
      });
    }
  }

  async function loadStudents(groupId) {
    if (!groupId) {
      return;
    }

    setStudentsState({
      status: "loading",
      students: [],
      message: "",
    });

    try {
      const response = await getProctorGroupStudents(groupId);
      const students = response.data?.data?.students;

      if (!Array.isArray(students)) {
        throw new Error("The group students response is invalid.");
      }

      setStudentsState({
        status: "ready",
        students,
        message: "",
      });

      setSelectedStudentId(
        students.length > 0
          ? String(students[0].intakeStudentId)
          : ""
      );
    } catch (error) {
      setStudentsState({
        status: "error",
        students: [],
        message: getErrorMessage(
          error,
          "Unable to load students in this group."
        ),
      });

      setSelectedStudentId("");
    }
  }

  async function loadInteractions(intakeStudentId) {
    if (!intakeStudentId) {
      return;
    }

    setInteractionsState({
      status: "loading",
      interactions: [],
      message: "",
    });

    try {
      const response =
        await getStudentParentInteractions(intakeStudentId);

      const interactions = response.data?.interactions;

      if (!Array.isArray(interactions)) {
        throw new Error("The interaction history response is invalid.");
      }

      setInteractionsState({
        status: "ready",
        interactions,
        message: "",
      });
    } catch (error) {
      setInteractionsState({
        status: "error",
        interactions: [],
        message: getErrorMessage(
          error,
          "Unable to load parent/guardian interaction history."
        ),
      });
    }
  }

  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    setSelectedStudentId("");
    setInteractionsState({
      status: "idle",
      interactions: [],
      message: "",
    });

    if (selectedGroupId) {
      loadStudents(selectedGroupId);
    } else {
      setStudentsState({
        status: "idle",
        students: [],
        message: "",
      });
    }
  }, [selectedGroupId]);

  useEffect(() => {
    if (selectedStudentId) {
      loadInteractions(selectedStudentId);
    } else {
      setInteractionsState({
        status: "idle",
        interactions: [],
        message: "",
      });
    }
  }, [selectedStudentId]);

  function resetForm() {
    setInteractionDate("");
    setInteractionMethod("in_person");
    setParentName("");
    setDiscussionDetails("");
    setParentResponse("");
    setProctorRemarks("");
    setFollowUpNotes("");
    setSubmitError("");
    setSuccessMessage("");
  }

  function handleGroupSelect(group) {
    setSelectedGroupId(String(group.groupId));
    resetForm();
  }

  function handleStudentSelect(event) {
    setSelectedStudentId(event.target.value);
    resetForm();
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSubmitError("");
    setSuccessMessage("");

    if (!selectedStudentId) {
      setSubmitError("Please select a student.");
      return;
    }

    if (
      !interactionDate ||
      !parentResponse.trim() ||
      !proctorRemarks.trim()
    ) {
      setSubmitError(
        "Interaction date, parent response, and Proctor remarks are required."
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await createParentInteraction({
        intakeStudentId: Number(selectedStudentId),
        interactionDate,
        interactionMethod,
        parentName: parentName.trim(),
        discussionDetails: discussionDetails.trim(),
        parentResponse: parentResponse.trim(),
        proctorRemarks: proctorRemarks.trim(),
        followUpNotes: followUpNotes.trim(),
      });

      setSuccessMessage(
        response.data?.message ||
          "Parent/guardian interaction recorded successfully."
      );

      setInteractionDate("");
      setParentName("");
      setDiscussionDetails("");
      setParentResponse("");
      setProctorRemarks("");
      setFollowUpNotes("");

      await loadInteractions(selectedStudentId);
    } catch (error) {
      setSubmitError(
        getErrorMessage(
          error,
          "Unable to record the parent/guardian interaction."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack parent-interaction-page">
      <section className="panel">
        <h2>Parent Interactions</h2>
        <p className="parent-interaction-help">
          Record and review interactions with a student's parent or guardian.
          Interaction records are available to the Proctor assigned to the
          student's group.
        </p>
      </section>

      {groupsState.status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading your assigned groups...</p>
        </div>
      ) : null}

      {groupsState.status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{groupsState.message}</p>
          <button type="button" className="button" onClick={loadGroups}>
            Try again
          </button>
        </div>
      ) : null}

      {groupsState.status === "ready" &&
      groupsState.groups.length === 0 ? (
        <div className="proctor-state">
          <p>
            No groups are currently assigned to you. Your groups will appear
            here after an administrator allocates them.
          </p>
        </div>
      ) : null}

      {groupsState.status === "ready" &&
      groupsState.groups.length > 0 ? (
        <>
          <GroupPicker
            groups={groupsState.groups}
            selectedGroupId={selectedGroupId}
            onSelect={handleGroupSelect}
          />

          {selectedGroup ? (
            <section className="panel">
              <h2>Select a student</h2>
              <p className="parent-interaction-help">
                {selectedGroup.groupName} · Registration year{" "}
                {selectedGroup.academicYear} · Section{" "}
                {selectedGroup.section || "Not set"}
              </p>

              {studentsState.status === "loading" ? (
                <div className="proctor-state" role="status">
                  <p>Loading students...</p>
                </div>
              ) : null}

              {studentsState.status === "error" ? (
                <div className="proctor-state">
                  <p className="form-error">{studentsState.message}</p>
                  <button
                    type="button"
                    className="button"
                    onClick={() => loadStudents(selectedGroupId)}
                  >
                    Try again
                  </button>
                </div>
              ) : null}

              {studentsState.status === "ready" &&
              studentsState.students.length === 0 ? (
                <div className="proctor-state">
                  <p>No active students were found in this group.</p>
                </div>
              ) : null}

              {studentsState.status === "ready" &&
              studentsState.students.length > 0 ? (
                <div className="field parent-interaction-student-select">
                  <label htmlFor="parent-interaction-student">
                    Student
                  </label>
                  <select
                    id="parent-interaction-student"
                    value={selectedStudentId}
                    onChange={handleStudentSelect}
                  >
                    {studentsState.students.map((student) => (
                      <option
                        key={student.intakeStudentId}
                        value={student.intakeStudentId}
                      >
                        {student.usn}
                        {student.fullName
                          ? ` - ${student.fullName}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </section>
          ) : null}

          {selectedStudent ? (
            <>
              <section className="panel">
                <div className="parent-interaction-student-heading">
                  <div>
                    <h2>Record parent/guardian interaction</h2>
                    <p className="parent-interaction-help">
                      {selectedStudent.usn}
                      {selectedStudent.fullName
                        ? ` · ${selectedStudent.fullName}`
                        : ""}
                    </p>
                  </div>
                  {selectedStudent.currentSemester ? (
                    <span className="parent-interaction-semester">
                      Semester {selectedStudent.currentSemester}
                    </span>
                  ) : null}
                </div>

                <form
                  className="parent-interaction-form"
                  onSubmit={handleSubmit}
                >
                  <div className="parent-interaction-form-grid">
                    <div className="field">
                      <label htmlFor="parent-interaction-date">
                        Interaction date
                      </label>
                      <input
                        id="parent-interaction-date"
                        type="date"
                        value={interactionDate}
                        onChange={(event) =>
                          setInteractionDate(event.target.value)
                        }
                        required
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="parent-interaction-method">
                        Interaction method
                      </label>
                      <select
                        id="parent-interaction-method"
                        value={interactionMethod}
                        onChange={(event) =>
                          setInteractionMethod(event.target.value)
                        }
                        required
                      >
                        {INTERACTION_METHODS.map((method) => (
                          <option
                            key={method.value}
                            value={method.value}
                          >
                            {method.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="parent-interaction-name">
                        Parent/guardian name (optional)
                      </label>
                      <input
                        id="parent-interaction-name"
                        type="text"
                        value={parentName}
                        onChange={(event) =>
                          setParentName(event.target.value)
                        }
                        maxLength={150}
                        placeholder="Enter parent or guardian name"
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="parent-interaction-discussion">
                      Discussion details (optional)
                    </label>
                    <textarea
                      id="parent-interaction-discussion"
                      rows={3}
                      value={discussionDetails}
                      onChange={(event) =>
                        setDiscussionDetails(event.target.value)
                      }
                      placeholder="Enter the topics discussed during the interaction..."
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="parent-interaction-response">
                      Parent response
                    </label>
                    <textarea
                      id="parent-interaction-response"
                      rows={3}
                      value={parentResponse}
                      onChange={(event) =>
                        setParentResponse(event.target.value)
                      }
                      placeholder="Record the parent's or guardian's response..."
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="parent-interaction-remarks">
                      Proctor remarks
                    </label>
                    <textarea
                      id="parent-interaction-remarks"
                      rows={3}
                      value={proctorRemarks}
                      onChange={(event) =>
                        setProctorRemarks(event.target.value)
                      }
                      placeholder="Enter your observations and remarks..."
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="parent-interaction-follow-up">
                      Follow-up notes (optional)
                    </label>
                    <textarea
                      id="parent-interaction-follow-up"
                      rows={3}
                      value={followUpNotes}
                      onChange={(event) =>
                        setFollowUpNotes(event.target.value)
                      }
                      placeholder="Enter any planned follow-up actions..."
                    />
                  </div>

                  {submitError ? (
                    <p className="form-error" role="alert">
                      {submitError}
                    </p>
                  ) : null}

                  {successMessage ? (
                    <p className="form-success" role="status">
                      {successMessage}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="button"
                    disabled={submitting}
                  >
                    {submitting ? "Saving..." : "Record interaction"}
                  </button>
                </form>
              </section>

              <InteractionHistory
                interactions={interactionsState.interactions}
                status={interactionsState.status}
                message={interactionsState.message}
                onRetry={() => loadInteractions(selectedStudentId)}
              />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default ProctorParentInteractionsPage;