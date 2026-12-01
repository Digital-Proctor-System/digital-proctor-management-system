import { useCallback, useEffect, useRef, useState } from "react";
import {
  downloadAdminAnnouncementAttachment,
  getAdminAnnouncements,
  publishAdminAnnouncement,
} from "../../api/announcementApi";
import { getErrorMessage } from "../../api/client";
import { getAllocationOptions } from "../../api/proctorAllocationApi";

const REGISTRATION_YEAR_PATTERN = /^\d{4}-\d{2}$/;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];

const TARGET_OPTIONS = [
  { value: "all_students", label: "All Students" },
  { value: "registration_year", label: "Selected Registration Year" },
];

function fileExtension(fileName) {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString();
}

function formatTargetLabel(item) {
  if (item.target_type === "all_students") {
    return "All Students";
  }

  if (item.target_type === "registration_year") {
    return item.academic_year
      ? `Registration Year: ${item.academic_year}`
      : item.intake_id
        ? `Registration Year (Intake #${item.intake_id})`
        : "Selected Registration Year";
  }

  return item.target_type || "—";
}

async function extractBlobErrorMessage(error, fallback) {
  const blob = error?.response?.data;

  if (blob instanceof Blob) {
    try {
      const text = await blob.text();
      const parsed = JSON.parse(text);
      if (typeof parsed?.message === "string" && parsed.message.trim() !== "") {
        return parsed.message;
      }
    } catch {
      // Ignore parse failure and fall back below.
    }
  }

  return getErrorMessage(error, fallback);
}

function AdminAnnouncementsPage() {
  const fileInputRef = useRef(null);

  const [targetType, setTargetType] = useState("all_students");
  const [registrationYear, setRegistrationYear] = useState("");
  const [resolvedIntake, setResolvedIntake] = useState(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState(null);

  const [formError, setFormError] = useState("");
  const [yearError, setYearError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishOutcome, setPublishOutcome] = useState(null);
  const [busyAction, setBusyAction] = useState("");

  const [announcements, setAnnouncements] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  const cleanYear = registrationYear.trim();
  const cleanTitle = title.trim();
  const cleanMessage = message.trim();
  const yearSelected = targetType === "registration_year";

  const loadAnnouncements = useCallback(async () => {
    setLoadingList(true);
    setListError("");

    try {
      const response = await getAdminAnnouncements();
      const rows = response.data?.announcements;
      setAnnouncements(Array.isArray(rows) ? rows : []);
    } catch (requestError) {
      setListError(
        getErrorMessage(
          requestError,
          "Unable to load announcements. Please try again."
        )
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  function resetPublishState() {
    setFormError("");
    setConfirmOpen(false);
    setPublishOutcome(null);
  }

  function validateAttachment(file) {
    if (!file) {
      return "";
    }

    const extension = fileExtension(file.name);

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return "Only PDF, DOC and DOCX documents are allowed.";
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      return "Attachment size exceeds the 5 MB limit.";
    }

    return "";
  }

  function validateBaseFields() {
    if (!TARGET_OPTIONS.some((option) => option.value === targetType)) {
      return "Please select a valid target audience.";
    }

    if (yearSelected && !REGISTRATION_YEAR_PATTERN.test(cleanYear)) {
      return "Please enter a valid registration year in YYYY-YY format (for example, 2024-25).";
    }

    if (!cleanTitle) {
      return "Announcement title is required.";
    }

    if (cleanTitle.length > 200) {
      return "Announcement title must not exceed 200 characters.";
    }

    if (!cleanMessage) {
      return "Announcement message is required.";
    }

    const attachmentError = validateAttachment(attachment);
    if (attachmentError) {
      return attachmentError;
    }

    return "";
  }

  async function resolveYearIntake(year) {
    setBusyAction("resolve-year");
    setYearError("");

    try {
      const response = await getAllocationOptions(year);
      const intake = response.data?.intake;

      if (!intake || !intake.intakeId) {
        setResolvedIntake(null);
        setYearError("Could not resolve intake ID for this registration year.");
        return null;
      }

      const resolved = {
        intakeId: intake.intakeId,
        academicYear: intake.academicYear || year,
      };
      setResolvedIntake(resolved);
      return resolved;
    } catch (requestError) {
      setResolvedIntake(null);
      setYearError(
        getErrorMessage(
          requestError,
          "Unable to verify this finalized registration year."
        )
      );
      return null;
    } finally {
      setBusyAction("");
    }
  }

  async function handleVerifyYear() {
    resetPublishState();

    if (!REGISTRATION_YEAR_PATTERN.test(cleanYear)) {
      setYearError(
        "Please enter a valid registration year in YYYY-YY format (for example, 2024-25)."
      );
      setResolvedIntake(null);
      return;
    }

    await resolveYearIntake(cleanYear);
  }

  function handleAttachmentChange(event) {
    const nextFile = event.target.files?.[0] || null;
    resetPublishState();

    if (!nextFile) {
      setAttachment(null);
      return;
    }

    const attachmentError = validateAttachment(nextFile);
    if (attachmentError) {
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setFormError(attachmentError);
      return;
    }

    setAttachment(nextFile);
  }

  function handleRemoveAttachment() {
    setAttachment(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    resetPublishState();
  }

  async function handleReviewPublish(event) {
    event.preventDefault();
    resetPublishState();

    const validationError = validateBaseFields();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    if (yearSelected) {
      const hasMatchingIntake =
        resolvedIntake && resolvedIntake.academicYear === cleanYear;

      if (!hasMatchingIntake) {
        const intake = await resolveYearIntake(cleanYear);
        if (!intake) {
          setFormError(
            "Verify a finalized registration year before publishing."
          );
          return;
        }
      }
    }

    setConfirmOpen(true);
  }

  async function handleConfirmPublish() {
    if (busyAction !== "") {
      return;
    }

    const validationError = validateBaseFields();
    if (validationError) {
      setFormError(validationError);
      setConfirmOpen(false);
      return;
    }

    if (yearSelected && (!resolvedIntake || !resolvedIntake.intakeId)) {
      setFormError("A verified registration year intake is required.");
      setConfirmOpen(false);
      return;
    }

    setBusyAction("publish");
    setFormError("");

    try {
      const response = await publishAdminAnnouncement({
        targetType,
        intakeId: yearSelected ? resolvedIntake.intakeId : undefined,
        title: cleanTitle,
        message: cleanMessage,
        attachment,
      });

      setPublishOutcome({
        message:
          response.data?.message || "Announcement published successfully.",
        announcement: response.data?.announcement || null,
      });

      setConfirmOpen(false);
      setTitle("");
      setMessage("");
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await loadAnnouncements();
    } catch (requestError) {
      setFormError(
        getErrorMessage(
          requestError,
          "Unable to publish the announcement. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleDownloadAttachment(item) {
    if (downloadingId !== null) {
      return;
    }

    setDownloadingId(item.announcement_id);
    setDownloadError("");

    try {
      const response = await downloadAdminAnnouncementAttachment(
        item.announcement_id
      );

      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.attachment_name || `announcement-${item.announcement_id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (requestError) {
      const messageText = await extractBlobErrorMessage(
        requestError,
        "Unable to download announcement attachment."
      );
      setDownloadError(messageText);
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>Publish announcement</h2>
        <p>
          Send an announcement to all students or to a finalized registration
          year. Optionally attach one PDF, DOC, or DOCX document (up to 5 MB).
        </p>

        <form className="form" onSubmit={handleReviewPublish}>
          <label>
            Target audience
            <select
              name="targetType"
              value={targetType}
              onChange={(event) => {
                setTargetType(event.target.value);
                setYearError("");
                resetPublishState();
              }}
            >
              {TARGET_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {yearSelected ? (
            <div className="option-card">
              <label>
                Registration year
                <div className="link-row">
                  <input
                    type="text"
                    name="registrationYear"
                    inputMode="numeric"
                    placeholder="2024-25"
                    value={registrationYear}
                    onChange={(event) => {
                      setRegistrationYear(event.target.value);
                      setResolvedIntake(null);
                      setYearError("");
                      resetPublishState();
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={handleVerifyYear}
                    disabled={busyAction !== ""}
                  >
                    {busyAction === "resolve-year"
                      ? "Checking year..."
                      : "Verify year"}
                  </button>
                </div>
                <span className="field-hint">
                  Use YYYY-YY. The finalized registration year is verified to
                  resolve its intake ID before publishing.
                </span>
              </label>

              {yearError ? <p className="form-error">{yearError}</p> : null}

              {resolvedIntake ? (
                <p className="form-success">
                  Verified registration year{" "}
                  <strong>{resolvedIntake.academicYear}</strong> (Intake ID:{" "}
                  {resolvedIntake.intakeId}).
                </p>
              ) : null}
            </div>
          ) : null}

          <label>
            Title
            <input
              type="text"
              name="title"
              maxLength={200}
              placeholder="Semester circular or notice title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                resetPublishState();
              }}
              required
            />
            <span className="field-hint">Maximum 200 characters.</span>
          </label>

          <label>
            Message
            <textarea
              name="message"
              rows={4}
              placeholder="Write the announcement details here. You may include links in the message text."
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                resetPublishState();
              }}
              required
            />
          </label>

          <label>
            Attachment (optional)
            <input
              ref={fileInputRef}
              type="file"
              name="attachment"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleAttachmentChange}
            />
            <span className="field-hint">
              Single PDF, DOC, or DOCX file, maximum 5 MB.
            </span>
          </label>

          {attachment ? (
            <ul className="order-list">
              <li>
                <span>
                  Selected file: <strong>{attachment.name}</strong> (
                  {(attachment.size / 1024).toFixed(1)} KB)
                </span>
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={handleRemoveAttachment}
                  disabled={busyAction !== ""}
                >
                  Remove attachment
                </button>
              </li>
            </ul>
          ) : null}

          <div className="row-actions">
            <button
              type="submit"
              className="button"
              disabled={busyAction !== ""}
            >
              {busyAction === "resolve-year"
                ? "Verifying registration year..."
                : "Review announcement"}
            </button>
          </div>
        </form>

        {formError ? <p className="form-error form-gap">{formError}</p> : null}

        {confirmOpen ? (
          <div className="option-card form-gap">
            <h3>Confirm publication</h3>
            <dl className="detail-list">
              <div>
                <dt>Audience</dt>
                <dd>
                  {yearSelected
                    ? `Registration Year ${resolvedIntake?.academicYear} (Intake #${resolvedIntake?.intakeId})`
                    : "All Students"}
                </dd>
              </div>
              <div>
                <dt>Title</dt>
                <dd>{cleanTitle}</dd>
              </div>
              <div>
                <dt>Attachment</dt>
                <dd>{attachment ? attachment.name : "Text-only (no attachment)"}</dd>
              </div>
            </dl>
            <div className="row-actions">
              <button
                type="button"
                className="button"
                onClick={handleConfirmPublish}
                disabled={busyAction !== ""}
              >
                {busyAction === "publish"
                  ? "Publishing..."
                  : "Confirm and publish"}
              </button>
              <button
                type="button"
                className="button button-quiet"
                onClick={() => setConfirmOpen(false)}
                disabled={busyAction !== ""}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {publishOutcome ? (
          <div className="result-block">
            <p className="form-success">{publishOutcome.message}</p>
            {publishOutcome.announcement ? (
              <dl className="detail-list">
                <div>
                  <dt>Announcement ID</dt>
                  <dd>{publishOutcome.announcement.announcementId}</dd>
                </div>
                <div>
                  <dt>Title</dt>
                  <dd>{publishOutcome.announcement.title}</dd>
                </div>
                {publishOutcome.announcement.attachmentName ? (
                  <div>
                    <dt>Attachment</dt>
                    <dd>{publishOutcome.announcement.attachmentName}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="panel stack">
        <div className="panel-heading">
          <div>
            <h2>Published announcements</h2>
            <p>Announcements created by your administrator account.</p>
          </div>
          <button
            type="button"
            className="button button-quiet"
            onClick={loadAnnouncements}
            disabled={loadingList}
          >
            {loadingList ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {listError ? <p className="form-error">{listError}</p> : null}
        {downloadError ? <p className="form-error">{downloadError}</p> : null}

        {loadingList ? (
          <p className="muted">Loading announcements...</p>
        ) : announcements.length === 0 ? (
          <p className="form-note">
            No announcements have been published yet.
          </p>
        ) : (
          <div className="stack">
            {announcements.map((item) => (
              <article key={item.announcement_id} className="option-card">
                <div className="panel-heading">
                  <div>
                    <h3>{item.title}</h3>
                    <p className="field-hint">
                      {formatTargetLabel(item)} · Published{" "}
                      {formatDateTime(item.created_at)}
                    </p>
                  </div>

                  {item.attachment_path ? (
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={() => handleDownloadAttachment(item)}
                      disabled={downloadingId !== null}
                    >
                      {downloadingId === item.announcement_id
                        ? "Downloading..."
                        : `Download ${item.attachment_name || "attachment"}`}
                    </button>
                  ) : (
                    <span className="badge badge-valid">Text only</span>
                  )}
                </div>

                <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                  {item.message}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminAnnouncementsPage;
