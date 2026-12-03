import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { getProctorGroups } from "../../api/proctorApi";
import {
  getProctorGroupActivities,
  getProctorGroupAchievements,
  reviewProctorActivity,
  reviewProctorAchievement,
  downloadProctorActivityAttachment,
  downloadProctorAchievementAttachment,
} from "../../api/proctorStudentRecordsApi";
import "./ProctorDashboard.css";
import "./ProctorStudentActivitiesPage.css";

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

function formatStatus(status) {
  if (!status) {
    return "Unknown";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

function getFileName(response, fallback) {
  const disposition = response.headers?.["content-disposition"];

  if (disposition) {
    const match =
      disposition.match(/filename\*=UTF-8''([^;]+)/i) ||
      disposition.match(/filename="?([^";]+)"?/i);

    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }

  return fallback;
}

function downloadBlob(response, fallbackName) {
  const blobUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = blobUrl;
  link.download = getFileName(response, fallbackName);
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(blobUrl);
}

function GroupPicker({ groups, selectedGroupId, onSelect }) {
  return (
    <section className="panel">
      <h2>Select a group</h2>
      <p className="student-activities-help">
        Review activities and achievements submitted by students in your
        assigned groups.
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

function SubmissionCard({
  kind,
  record,
  groupId,
  feedback,
  onFeedbackChange,
  onReview,
  onDownload,
  downloading,
  reviewing,
}) {
  const isActivity = kind === "activity";

  const id = isActivity
    ? record.activity_id
    : record.achievement_id;

  const title = isActivity
    ? record.activity_title
    : record.achievement_title;

  const category = isActivity
    ? record.activity_category
    : record.achievement_category;

  const date = isActivity
    ? record.activity_date
    : record.achievement_date;

  const organization = isActivity
    ? record.organization_name
    : record.issuing_organization;

  const hasAttachment = Boolean(record.attachment_path);
  const pending = record.verification_status === "pending";

  const details = isActivity
    ? [
        ["Event type", record.event_type],
        ["Event level", record.event_level],
        ["Position", record.certification_position],
      ]
    : [
        ["Semester", record.semester_number
          ? `Semester ${record.semester_number}`
          : null],
      ];

  const downloadLabel = isActivity
    ? "Download attachment"
    : "Download certificate";

  return (
    <article className="student-submission-card">
      <div className="student-submission-header">
        <div className="student-submission-title">
          <h3>{title || "Untitled submission"}</h3>
          <p>
            {record.usn}
            {record.full_name ? ` · ${record.full_name}` : ""}
          </p>
        </div>

        <span
          className={`student-submission-status status-${record.verification_status}`}
        >
          {formatStatus(record.verification_status)}
        </span>
      </div>

      <div className="student-submission-meta">
        {category ? (
          <span>
            <strong>Category:</strong> {category}
          </span>
        ) : null}

        {date ? (
          <span>
            <strong>{isActivity ? "Activity date" : "Achievement date"}:</strong>{" "}
            {formatDate(date)}
          </span>
        ) : null}

        {organization ? (
          <span>
            <strong>{isActivity ? "Organization" : "Issuing organization"}:</strong>{" "}
            {organization}
          </span>
        ) : null}

        {details.map(([label, value]) =>
          value ? (
            <span key={label}>
              <strong>{label}:</strong> {value}
            </span>
          ) : null
        )}
      </div>

      {record.description ? (
        <div className="student-submission-description">
          <strong>Description</strong>
          <p>{record.description}</p>
        </div>
      ) : null}

      {record.proctor_feedback ? (
        <div className="student-submission-feedback">
          <strong>Previous Proctor feedback</strong>
          <p>{record.proctor_feedback}</p>
        </div>
      ) : null}

      <div className="student-submission-actions">
        {hasAttachment ? (
          <button
            type="button"
            className="button button-secondary"
            disabled={downloading}
            onClick={() => onDownload(kind, id)}
          >
            {downloading ? "Downloading..." : downloadLabel}
          </button>
        ) : (
          <span className="student-submission-no-attachment">
            No attachment submitted
          </span>
        )}
      </div>

      {pending ? (
        <div className="student-submission-review">
          <div className="field">
            <label htmlFor={`${kind}-feedback-${id}`}>
              Proctor feedback (optional)
            </label>
            <textarea
              id={`${kind}-feedback-${id}`}
              rows={3}
              maxLength={5000}
              value={feedback}
              onChange={(event) =>
                onFeedbackChange(kind, id, event.target.value)
              }
              placeholder="Enter feedback for the student..."
              disabled={reviewing}
            />
          </div>

          <div className="student-submission-review-actions">
            <button
              type="button"
              className="button"
              disabled={reviewing}
              onClick={() => onReview(kind, record, "verified")}
            >
              {reviewing ? "Saving..." : "Verify"}
            </button>

            <button
              type="button"
              className="button button-danger"
              disabled={reviewing}
              onClick={() => onReview(kind, record, "rejected")}
            >
              {reviewing ? "Saving..." : "Reject"}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function SubmissionSection({
  kind,
  title,
  description,
  records,
  status,
  message,
  groupId,
  feedbackValues,
  onFeedbackChange,
  onReview,
  onDownload,
  downloadingKey,
  reviewingKey,
  onRetry,
}) {
  const isActivity = kind === "activity";

  const pendingCount = records.filter(
    (record) => record.verification_status === "pending"
  ).length;

  return (
    <section className="panel">
      <div className="student-activities-section-heading">
        <div>
          <h2>{title}</h2>
          <p className="student-activities-help">{description}</p>
        </div>

        {status === "ready" ? (
          <div className="student-activities-count">
            {records.length} record{records.length === 1 ? "" : "s"}
            {pendingCount > 0 ? ` · ${pendingCount} pending` : ""}
          </div>
        ) : null}
      </div>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading {isActivity ? "activities" : "achievements"}...</p>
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

      {status === "ready" && records.length === 0 ? (
        <div className="proctor-state">
          <p>
            No student {isActivity ? "activities" : "achievements"} have been
            submitted for this group yet.
          </p>
        </div>
      ) : null}

      {status === "ready" && records.length > 0 ? (
        <div className="student-submission-list">
          {records.map((record) => {
            const id = isActivity
              ? record.activity_id
              : record.achievement_id;

            const key = `${kind}:${id}`;

            return (
              <SubmissionCard
                key={key}
                kind={kind}
                record={record}
                groupId={groupId}
                feedback={feedbackValues[key] || ""}
                onFeedbackChange={onFeedbackChange}
                onReview={onReview}
                onDownload={onDownload}
                downloading={downloadingKey === key}
                reviewing={reviewingKey === key}
              />
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function ProctorStudentActivitiesPage() {
  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });

  const [selectedGroupId, setSelectedGroupId] = useState("");

  const [activitiesState, setActivitiesState] = useState({
    status: "idle",
    records: [],
    message: "",
  });

  const [achievementsState, setAchievementsState] = useState({
    status: "idle",
    records: [],
    message: "",
  });

  const [feedbackValues, setFeedbackValues] = useState({});
  const [reviewingKey, setReviewingKey] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [pageError, setPageError] = useState("");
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

      setSelectedGroupId(
        groups.length > 0 ? String(groups[0].groupId) : ""
      );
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

  async function loadRecords(groupId) {
    if (!groupId) {
      return;
    }

    setActivitiesState({
      status: "loading",
      records: [],
      message: "",
    });

    setAchievementsState({
      status: "loading",
      records: [],
      message: "",
    });

    setFeedbackValues({});
    setPageError("");
    setSuccessMessage("");

    const [activityResult, achievementResult] = await Promise.allSettled([
      getProctorGroupActivities(groupId),
      getProctorGroupAchievements(groupId),
    ]);

    if (activityResult.status === "fulfilled") {
      const records = activityResult.value.data?.activities;

      setActivitiesState({
        status: Array.isArray(records) ? "ready" : "error",
        records: Array.isArray(records) ? records : [],
        message: Array.isArray(records)
          ? ""
          : "The activities response is invalid.",
      });
    } else {
      setActivitiesState({
        status: "error",
        records: [],
        message: getErrorMessage(
          activityResult.reason,
          "Unable to load student activities."
        ),
      });
    }

    if (achievementResult.status === "fulfilled") {
      const records = achievementResult.value.data?.achievements;

      setAchievementsState({
        status: Array.isArray(records) ? "ready" : "error",
        records: Array.isArray(records) ? records : [],
        message: Array.isArray(records)
          ? ""
          : "The achievements response is invalid.",
      });
    } else {
      setAchievementsState({
        status: "error",
        records: [],
        message: getErrorMessage(
          achievementResult.reason,
          "Unable to load student achievements."
        ),
      });
    }
  }

  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    if (selectedGroupId) {
      loadRecords(selectedGroupId);
    } else {
      setActivitiesState({
        status: "idle",
        records: [],
        message: "",
      });

      setAchievementsState({
        status: "idle",
        records: [],
        message: "",
      });
    }
  }, [selectedGroupId]);

  function handleGroupSelect(group) {
    setSelectedGroupId(String(group.groupId));
    setFeedbackValues({});
    setPageError("");
    setSuccessMessage("");
  }

  function handleFeedbackChange(kind, id, value) {
    const key = `${kind}:${id}`;

    setFeedbackValues((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleReview(kind, record, verificationStatus) {
    const isActivity = kind === "activity";
    const id = isActivity ? record.activity_id : record.achievement_id;
    const key = `${kind}:${id}`;
    const feedback = feedbackValues[key] || "";

    setReviewingKey(key);
    setPageError("");
    setSuccessMessage("");

    try {
      if (isActivity) {
        await reviewProctorActivity(
          id,
          Number(selectedGroupId),
          verificationStatus,
          feedback.trim()
        );
      } else {
        await reviewProctorAchievement(
          id,
          Number(selectedGroupId),
          verificationStatus,
          feedback.trim()
        );
      }

      const updateRecord = (item) => {
        const itemId = isActivity
          ? item.activity_id
          : item.achievement_id;

        return itemId === id
          ? {
              ...item,
              verification_status: verificationStatus,
              proctor_feedback: feedback.trim() || null,
            }
          : item;
      };

      if (isActivity) {
        setActivitiesState((current) => ({
          ...current,
          records: current.records.map(updateRecord),
        }));
      } else {
        setAchievementsState((current) => ({
          ...current,
          records: current.records.map(updateRecord),
        }));
      }

      setSuccessMessage(
        `${isActivity ? "Activity" : "Achievement"} ${verificationStatus} successfully.`
      );

      setFeedbackValues((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } catch (error) {
      setPageError(
        getErrorMessage(
          error,
          `Unable to ${verificationStatus === "verified" ? "verify" : "reject"} this submission.`
        )
      );
    } finally {
      setReviewingKey(null);
    }
  }

  async function handleDownload(kind, recordId) {
    const isActivity = kind === "activity";
    const key = `${kind}:${recordId}`;

    setDownloadingKey(key);
    setPageError("");

    try {
      const response = isActivity
        ? await downloadProctorActivityAttachment(
            selectedGroupId,
            recordId
          )
        : await downloadProctorAchievementAttachment(
            selectedGroupId,
            recordId
          );

      const fallbackName = isActivity
        ? `activity-${recordId}-attachment`
        : `achievement-${recordId}-certificate`;

      downloadBlob(response, fallbackName);
    } catch {
      setPageError(
        `Unable to download the ${isActivity ? "activity attachment" : "achievement certificate"}.`
      );
    } finally {
      setDownloadingKey(null);
    }
  }

  return (
    <div className="page-stack student-activities-page">
      <section className="panel">
        <h2>Student Activities</h2>
        <p className="student-activities-help">
          Review activity submissions, achievements, and certificates from
          students in your assigned groups. Only pending submissions can be
          verified or rejected.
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
              <section className="panel student-activities-selected-group">
                <h2>{selectedGroup.groupName}</h2>
                <p className="student-activities-help">
                  Registration year {selectedGroup.academicYear}
                  {selectedGroup.section
                    ? ` · Section ${selectedGroup.section}`
                    : ""}
                </p>
              </section>

              {pageError ? (
                <p className="form-error" role="alert">
                  {pageError}
                </p>
              ) : null}

              {successMessage ? (
                <p className="form-success" role="status">
                  {successMessage}
                </p>
              ) : null}

              <SubmissionSection
                kind="activity"
                title="Student Activities"
                description="Review activities, events, participation, and related submissions."
                records={activitiesState.records}
                status={activitiesState.status}
                message={activitiesState.message}
                groupId={selectedGroupId}
                feedbackValues={feedbackValues}
                onFeedbackChange={handleFeedbackChange}
                onReview={handleReview}
                onDownload={handleDownload}
                downloadingKey={downloadingKey}
                reviewingKey={reviewingKey}
                onRetry={() => loadRecords(selectedGroupId)}
              />

              <SubmissionSection
                kind="achievement"
                title="Student Achievements"
                description="Review achievements and inspect submitted certificates."
                records={achievementsState.records}
                status={achievementsState.status}
                message={achievementsState.message}
                groupId={selectedGroupId}
                feedbackValues={feedbackValues}
                onFeedbackChange={handleFeedbackChange}
                onReview={handleReview}
                onDownload={handleDownload}
                downloadingKey={downloadingKey}
                reviewingKey={reviewingKey}
                onRetry={() => loadRecords(selectedGroupId)}
              />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default ProctorStudentActivitiesPage;