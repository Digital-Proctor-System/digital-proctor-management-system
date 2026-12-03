import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorGroups,
} from "../../api/proctorApi";
import {
  createProctorHodMeeting,
  getProctorGroupHodMeetings,
} from "../../api/proctorHodMeetingApi";
import "./ProctorDashboard.css";
import "./ProctorHodMeetingsPage.css";

const SEMESTERS = [3, 4, 5, 6, 7, 8];

function getDefaultSemester(group) {
  const semester = Number(group?.currentSemester);

  return SEMESTERS.includes(semester) ? String(semester) : "3";
}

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

function GroupPicker({ groups, selectedGroupId, onSelect }) {
  return (
    <section className="panel">
      <h2>Select a group</h2>
      <p className="hod-meeting-help">
        Choose one of your currently assigned groups to view or record its HOD
        meetings.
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

function HODMeetingHistory({ meetings, status, message, onRetry }) {
  return (
    <section className="panel">
      <div className="hod-meeting-section-heading">
        <div>
          <h2>HOD meeting history</h2>
          <p className="hod-meeting-help">
            Previously recorded meetings for the selected group.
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
          <p>Loading HOD meeting history...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
        </div>
      ) : null}

      {status === "ready" && meetings.length === 0 ? (
        <div className="proctor-state">
          <p>No HOD meetings have been recorded for this group yet.</p>
        </div>
      ) : null}

      {status === "ready" && meetings.length > 0 ? (
        <div className="table-wrap hod-meeting-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Semester</th>
                <th>Meeting date</th>
                <th>Discussion details</th>
              </tr>
            </thead>
            <tbody>
              {meetings.map((meeting) => (
                <tr key={meeting.hod_meeting_id}>
                  <td>Semester {meeting.semester_number}</td>
                  <td>{formatDate(meeting.meeting_date)}</td>
                  <td className="hod-meeting-discussion">
                    {meeting.discussion_details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function ProctorHodMeetingsPage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });

  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [meetingsState, setMeetingsState] = useState({
    status: "idle",
    meetings: [],
    message: "",
  });

  const [semesterNumber, setSemesterNumber] = useState("3");
  const [meetingDate, setMeetingDate] = useState("");
  const [discussionDetails, setDiscussionDetails] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedGroup = groupsState.groups.find(
    (group) => String(group.groupId) === selectedGroupId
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
        const firstGroup = groups[0];
        setSelectedGroupId(String(firstGroup.groupId));
        setSemesterNumber(getDefaultSemester(firstGroup));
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

  async function loadMeetings(groupId) {
    if (!groupId) {
      return;
    }

    setMeetingsState({
      status: "loading",
      meetings: [],
      message: "",
    });

    try {
      const response = await getProctorGroupHodMeetings(groupId);
      const meetings = response.data?.meetings;

      if (!Array.isArray(meetings)) {
        throw new Error("The HOD meeting history response is invalid.");
      }

      setMeetingsState({
        status: "ready",
        meetings,
        message: "",
      });
    } catch (error) {
      setMeetingsState({
        status: "error",
        meetings: [],
        message: getErrorMessage(
          error,
          "Unable to load HOD meeting history."
        ),
      });
    }
  }

  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    if (selectedGroupId) {
      loadMeetings(selectedGroupId);
    } else {
      setMeetingsState({
        status: "idle",
        meetings: [],
        message: "",
      });
    }
  }, [selectedGroupId]);

  function handleGroupSelect(group) {
    setSelectedGroupId(String(group.groupId));
    setSemesterNumber(getDefaultSemester(group));
    setSubmitError("");
    setSuccessMessage("");
  }

  const existingMeeting =
    meetingsState.status === "ready"
      ? meetingsState.meetings.find(
          (meeting) =>
            Number(meeting.semester_number) === Number(semesterNumber)
        )
      : null;

  async function handleSubmit(event) {
    event.preventDefault();

    setSubmitError("");
    setSuccessMessage("");

    if (!selectedGroupId) {
      setSubmitError("Please select a group.");
      return;
    }

    if (!meetingDate || !discussionDetails.trim()) {
      setSubmitError("Meeting date and discussion details are required.");
      return;
    }

    if (existingMeeting) {
      setSubmitError(
        "An HOD meeting has already been recorded for this group and semester."
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await createProctorHodMeeting({
        groupId: Number(selectedGroupId),
        semesterNumber: Number(semesterNumber),
        meetingDate,
        discussionDetails: discussionDetails.trim(),
      });

      const savedMeeting = response.data?.meeting;

      setSuccessMessage(
        response.data?.message || "HOD meeting recorded successfully."
      );

      setDiscussionDetails("");

      if (savedMeeting) {
        setMeetingsState((current) => ({
          status: "ready",
          message: "",
          meetings: [
            ...current.meetings,
            {
              hod_meeting_id: savedMeeting.hodMeetingId,
              group_id: savedMeeting.groupId,
              semester_number: savedMeeting.semesterNumber,
              meeting_date: savedMeeting.meetingDate,
              discussion_details: savedMeeting.discussionDetails,
            },
          ].sort(
            (left, right) =>
              Number(left.semester_number) - Number(right.semester_number)
          ),
        }));
      } else {
        await loadMeetings(selectedGroupId);
      }
    } catch (error) {
      setSubmitError(
        getErrorMessage(error, "Unable to record the HOD meeting.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack hod-meeting-page">
      <section className="panel">
        <h2>HOD Meetings</h2>
        <p className="hod-meeting-help">
          Record completed meetings with the Head of Department for each
          assigned group and semester. One meeting record is allowed per group
          per semester.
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

      {groupsState.status === "ready" && groupsState.groups.length === 0 ? (
        <div className="proctor-state">
          <p>
            No groups are currently assigned to you. Your groups will appear
            here after an administrator allocates them.
          </p>
        </div>
      ) : null}

      {groupsState.status === "ready" && groupsState.groups.length > 0 ? (
        <>
          <GroupPicker
            groups={groupsState.groups}
            selectedGroupId={selectedGroupId}
            onSelect={handleGroupSelect}
          />

          {selectedGroup ? (
            <>
              <section className="panel">
                <h2>Record a completed HOD meeting</h2>
                <p className="hod-meeting-help">
                  {selectedGroup.groupName} · Registration year{" "}
                  {selectedGroup.academicYear} · Section{" "}
                  {selectedGroup.section || "Not set"}
                </p>

                {existingMeeting ? (
                  <div className="hod-meeting-recorded" role="status">
                    <strong>Meeting already recorded</strong>
                    <p>
                      A meeting for Semester {semesterNumber} was recorded on{" "}
                      {formatDate(existingMeeting.meeting_date)}. See the
                      history below for its discussion details.
                    </p>
                  </div>
                ) : (
                  <form
                    className="hod-meeting-form"
                    onSubmit={handleSubmit}
                  >
                    <div className="hod-meeting-form-grid">
                      <div className="field">
                        <label htmlFor="hod-meeting-semester">Semester</label>
                        <select
                          id="hod-meeting-semester"
                          value={semesterNumber}
                          onChange={(event) =>
                            setSemesterNumber(event.target.value)
                          }
                          required
                        >
                          {SEMESTERS.map((semester) => (
                            <option key={semester} value={semester}>
                              Semester {semester}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label htmlFor="hod-meeting-date">Meeting date</label>
                        <input
                          id="hod-meeting-date"
                          type="date"
                          value={meetingDate}
                          onChange={(event) =>
                            setMeetingDate(event.target.value)
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="hod-meeting-discussion">
                        Discussion details
                      </label>
                      <textarea
                        id="hod-meeting-discussion"
                        rows={5}
                        value={discussionDetails}
                        onChange={(event) =>
                          setDiscussionDetails(event.target.value)
                        }
                        maxLength={10000}
                        placeholder="Enter the main topics discussed, decisions, and follow-up points..."
                        required
                      />
                      <p className="field-hint">
                        {discussionDetails.length}/10000 characters
                      </p>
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
                      disabled={
                        submitting ||
                        meetingsState.status === "loading" ||
                        meetingsState.status === "error"
                      }
                    >
                      {submitting ? "Saving..." : "Record HOD meeting"}
                    </button>

                    {meetingsState.status === "error" ? (
                      <p className="field-hint">
                        Meeting history must load successfully before you can
                        submit a new record.
                      </p>
                    ) : null}
                  </form>
                )}
              </section>

              <HODMeetingHistory
                meetings={meetingsState.meetings}
                status={meetingsState.status}
                message={meetingsState.message}
                onRetry={() => loadMeetings(selectedGroupId)}
              />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default ProctorHodMeetingsPage;