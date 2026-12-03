import { useCallback, useEffect, useState } from "react";
import {
  downloadStudentAchievementAttachment,
  downloadStudentActivityAttachment,
  getStudentAchievements,
  getStudentActivities,
  getStudentMeetings,
  submitStudentAchievement,
  submitStudentActivity,
} from "../../api/studentProctorBookApi";
import { getErrorMessage } from "../../api/client";

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];

const SECTIONS = [
  { id: "meetings", label: "Meetings" },
  { id: "achievements", label: "Achievements" },
  { id: "activities", label: "Activities" },
];

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) {
    return "—";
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

function formatTime(value) {
  if (!value) {
    return "—";
  }

  return String(value).slice(0, 5);
}

function formatStatus(status) {
  if (!status) {
    return "Unknown";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

function validateCertificate(file) {
  if (!file) {
    return "";
  }

  const dot = file.name.lastIndexOf(".");
  const extension = dot === -1 ? "" : file.name.slice(dot).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return "Only PDF, DOC and DOCX certificates are allowed.";
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "Certificate size must not exceed 5 MB.";
  }

  return "";
}

function attachmentFilename(path, fallback) {
  if (!path) {
    return fallback;
  }

  const filename = String(path).split(/[\\/]/).pop();
  return filename || fallback;
}

async function extractBlobErrorMessage(error, fallback) {
  const blob = error?.response?.data;

  if (blob instanceof Blob) {
    try {
      const text = await blob.text();
      const parsed = JSON.parse(text);

      if (typeof parsed?.message === "string" && parsed.message.trim()) {
        return parsed.message;
      }
    } catch {
      // Use the fallback message if the response is not JSON.
    }
  }

  return getErrorMessage(error, fallback);
}

function StatusBadge({ status }) {
  const normalizedStatus = String(status || "").toLowerCase();

  return (
    <span
      className={`badge ${
        normalizedStatus === "verified" ? "badge-valid" : ""
      }`}
    >
      {formatStatus(normalizedStatus)}
    </span>
  );
}

function StudentProctorBookPage() {
  const [activeSection, setActiveSection] = useState("meetings");

  const [meetings, setMeetings] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [activities, setActivities] = useState([]);

  const [loadingMeetings, setLoadingMeetings] = useState(true);
  const [loadingAchievements, setLoadingAchievements] = useState(true);
  const [loadingActivities, setLoadingActivities] = useState(true);

  const [meetingsError, setMeetingsError] = useState("");
  const [achievementsError, setAchievementsError] = useState("");
  const [activitiesError, setActivitiesError] = useState("");

  const [achievementFormError, setAchievementFormError] = useState("");
  const [activityFormError, setActivityFormError] = useState("");

  const [achievementSuccess, setAchievementSuccess] = useState("");
  const [activitySuccess, setActivitySuccess] = useState("");

  const [busyForm, setBusyForm] = useState("");
  const [downloadingKey, setDownloadingKey] = useState("");
  const [downloadError, setDownloadError] = useState("");

  const loadMeetings = useCallback(async () => {
    setLoadingMeetings(true);
    setMeetingsError("");

    try {
      const response = await getStudentMeetings();
      const rows = response.data?.meetings;

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected meetings response.");
      }

      setMeetings(rows);
    } catch (error) {
      setMeetingsError(
        getErrorMessage(error, "Unable to load your meetings.")
      );
    } finally {
      setLoadingMeetings(false);
    }
  }, []);

  const loadAchievements = useCallback(async () => {
    setLoadingAchievements(true);
    setAchievementsError("");

    try {
      const response = await getStudentAchievements();
      const rows = response.data?.achievements;

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected achievements response.");
      }

      setAchievements(rows);
    } catch (error) {
      setAchievementsError(
        getErrorMessage(error, "Unable to load your achievements.")
      );
    } finally {
      setLoadingAchievements(false);
    }
  }, []);

  const loadActivities = useCallback(async () => {
    setLoadingActivities(true);
    setActivitiesError("");

    try {
      const response = await getStudentActivities();
      const rows = response.data?.activities;

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected activities response.");
      }

      setActivities(rows);
    } catch (error) {
      setActivitiesError(
        getErrorMessage(error, "Unable to load your activities.")
      );
    } finally {
      setLoadingActivities(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
    loadAchievements();
    loadActivities();
  }, [loadMeetings, loadAchievements, loadActivities]);

  async function handleDownload(type, item) {
    if (downloadingKey) {
      return;
    }

    const id =
      type === "achievement" ? item.achievement_id : item.activity_id;

    const key = `${type}-${id}`;
    setDownloadingKey(key);
    setDownloadError("");

    try {
      const response =
        type === "achievement"
          ? await downloadStudentAchievementAttachment(id)
          : await downloadStudentActivityAttachment(id);

      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download = attachmentFilename(
        item.attachment_path,
        `${type}-${id}`
      );

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      setDownloadError(
        await extractBlobErrorMessage(
          error,
          "Unable to download the certificate."
        )
      );
    } finally {
      setDownloadingKey("");
    }
  }

  async function handleAchievementSubmit(event) {
    event.preventDefault();

    setAchievementFormError("");
    setAchievementSuccess("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    const title = String(formData.get("achievementTitle") || "").trim();
    const category = String(
      formData.get("achievementCategory") || ""
    ).trim();
    const description = String(formData.get("description") || "").trim();
    const semester = Number(formData.get("semesterNumber"));
    const certificate = formData.get("certificate");

    if (!title || !category || !description) {
      setAchievementFormError(
        "Title, category and description are required."
      );
      return;
    }

    if (title.length > 200) {
      setAchievementFormError("Title must not exceed 200 characters.");
      return;
    }

    if (category.length > 100) {
      setAchievementFormError("Category must not exceed 100 characters.");
      return;
    }

    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      setAchievementFormError("Please select a valid semester.");
      return;
    }

    const certificateError = validateCertificate(certificate);
    if (certificateError) {
      setAchievementFormError(certificateError);
      return;
    }

    formData.set("achievementTitle", title);
    formData.set("achievementCategory", category);
    formData.set("description", description);

    setBusyForm("achievement");

    try {
      const response = await submitStudentAchievement(formData);

      setAchievementSuccess(
        response.data?.message ||
          "Achievement submitted successfully. It is now awaiting Proctor review."
      );

      form.reset();
      await loadAchievements();
    } catch (error) {
      setAchievementFormError(
        getErrorMessage(
          error,
          "Unable to submit your achievement. Please try again."
        )
      );
    } finally {
      setBusyForm("");
    }
  }

  async function handleActivitySubmit(event) {
    event.preventDefault();

    setActivityFormError("");
    setActivitySuccess("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    const title = String(formData.get("activityTitle") || "").trim();
    const category = String(
      formData.get("activityCategory") || ""
    ).trim();
    const description = String(formData.get("description") || "").trim();
    const certificate = formData.get("certificate");

    if (!title || !category || !description) {
      setActivityFormError(
        "Title, category and description are required."
      );
      return;
    }

    if (title.length > 200) {
      setActivityFormError("Title must not exceed 200 characters.");
      return;
    }

    if (category.length > 100) {
      setActivityFormError("Category must not exceed 100 characters.");
      return;
    }

    const certificateError = validateCertificate(certificate);
    if (certificateError) {
      setActivityFormError(certificateError);
      return;
    }

    formData.set("activityTitle", title);
    formData.set("activityCategory", category);
    formData.set("description", description);

    setBusyForm("activity");

    try {
      const response = await submitStudentActivity(formData);

      setActivitySuccess(
        response.data?.message ||
          "Activity submitted successfully. It is now awaiting Proctor review."
      );

      form.reset();
      await loadActivities();
    } catch (error) {
      setActivityFormError(
        getErrorMessage(
          error,
          "Unable to submit your activity. Please try again."
        )
      );
    } finally {
      setBusyForm("");
    }
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <div>
          <h2>Proctor Book</h2>
          <p>
            View your Proctor meetings and maintain your achievement and
            activity records.
          </p>
        </div>

        <div className="row-actions" aria-label="Proctor Book sections">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={
                activeSection === section.id
                  ? "button"
                  : "button button-quiet"
              }
              onClick={() => setActiveSection(section.id)}
            >
              {section.label}
            </button>
          ))}
        </div>

        {downloadError ? (
          <p className="form-error" role="alert">
            {downloadError}
          </p>
        ) : null}
      </section>

      {activeSection === "meetings" ? (
        <section className="panel stack">
          <div className="panel-heading">
            <div>
              <h2>Proctor Meetings</h2>
              <p>
                View meetings scheduled for you by your Proctor.
              </p>
            </div>

            <button
              type="button"
              className="button button-quiet"
              onClick={loadMeetings}
              disabled={loadingMeetings}
            >
              {loadingMeetings ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {loadingMeetings ? (
            <p className="muted" role="status">
              Loading meetings...
            </p>
          ) : null}

          {!loadingMeetings && meetingsError ? (
            <div className="stack">
              <p className="form-error" role="alert">
                {meetingsError}
              </p>
              <div>
                <button
                  type="button"
                  className="button"
                  onClick={loadMeetings}
                >
                  Try again
                </button>
              </div>
            </div>
          ) : null}

          {!loadingMeetings &&
          !meetingsError &&
          meetings.length === 0 ? (
            <p className="form-note">
              There are no meetings scheduled for you at the moment.
            </p>
          ) : null}

          {!loadingMeetings && !meetingsError && meetings.length > 0 ? (
            <div className="stack">
              {meetings.map((meeting) => (
                <article
                  key={meeting.meeting_id}
                  className="option-card stack"
                >
                  <div className="panel-heading">
                    <div>
                      <h3>{meeting.title}</h3>
                      <p className="field-hint">
                        Scheduled: {formatDate(meeting.meeting_date)}
                        {" · "}
                        {formatTime(meeting.start_time)}
                      </p>
                    </div>

                    {meeting.meeting_status ? (
                      <StatusBadge status={meeting.meeting_status} />
                    ) : null}
                  </div>

                  <dl className="detail-list">
                    {meeting.meeting_mode ? (
                      <div>
                        <dt>Mode</dt>
                        <dd>{meeting.meeting_mode}</dd>
                      </div>
                    ) : null}

                    {meeting.venue ? (
                      <div>
                        <dt>Venue</dt>
                        <dd>{meeting.venue}</dd>
                      </div>
                    ) : null}

                    {meeting.meeting_link ? (
                      <div>
                        <dt>Meeting link</dt>
                        <dd>
                          <a
                            href={meeting.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Join meeting
                          </a>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {meeting.instructions ? (
                    <div>
                      <h4>Instructions</h4>
                      <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                        {meeting.instructions}
                      </p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {activeSection === "achievements" ? (
        <div className="stack">
          <section className="panel stack">
            <div>
              <h2>Submit Achievement</h2>
              <p>
                Record an achievement and optionally attach its certificate.
                Submitted records will be reviewed by your Proctor.
              </p>
            </div>

            <form className="form" onSubmit={handleAchievementSubmit}>
              <label>
                Semester
                <select name="semesterNumber" defaultValue="" required>
                  <option value="" disabled>
                    Select semester
                  </option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
                    <option key={semester} value={semester}>
                      Semester {semester}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Achievement title
                <input
                  type="text"
                  name="achievementTitle"
                  maxLength={200}
                  placeholder="Enter achievement title"
                  required
                />
              </label>

              <label>
                Category
                <input
                  type="text"
                  name="achievementCategory"
                  maxLength={100}
                  placeholder="For example, Academic, Sports, Technical"
                  required
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  rows={4}
                  placeholder="Describe your achievement"
                  required
                />
              </label>

              <label>
                Achievement date (optional)
                <input type="date" name="achievementDate" />
              </label>

              <label>
                Issuing organization (optional)
                <input
                  type="text"
                  name="issuingOrganization"
                  maxLength={200}
                  placeholder="Organization or institution name"
                />
              </label>

              <label>
                Certificate (optional)
                <input
                  type="file"
                  name="certificate"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                />
                <span className="field-hint">
                  PDF, DOC or DOCX. Maximum file size: 5 MB.
                </span>
              </label>

              {achievementFormError ? (
                <p className="form-error" role="alert">
                  {achievementFormError}
                </p>
              ) : null}

              {achievementSuccess ? (
                <p className="form-success" role="status">
                  {achievementSuccess}
                </p>
              ) : null}

              <div className="row-actions">
                <button
                  type="submit"
                  className="button"
                  disabled={busyForm !== ""}
                >
                  {busyForm === "achievement"
                    ? "Submitting..."
                    : "Submit achievement"}
                </button>
              </div>
            </form>
          </section>

          <section className="panel stack">
            <div className="panel-heading">
              <div>
                <h2>My Achievements</h2>
                <p>
                  View your submitted achievements and their review status.
                </p>
              </div>

              <button
                type="button"
                className="button button-quiet"
                onClick={loadAchievements}
                disabled={loadingAchievements}
              >
                {loadingAchievements ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {loadingAchievements ? (
              <p className="muted">Loading achievements...</p>
            ) : null}

            {!loadingAchievements && achievementsError ? (
              <div className="stack">
                <p className="form-error">{achievementsError}</p>
                <div>
                  <button
                    type="button"
                    className="button"
                    onClick={loadAchievements}
                  >
                    Try again
                  </button>
                </div>
              </div>
            ) : null}

            {!loadingAchievements &&
            !achievementsError &&
            achievements.length === 0 ? (
              <p className="form-note">
                You have not submitted any achievements yet.
              </p>
            ) : null}

            {!loadingAchievements &&
            !achievementsError &&
            achievements.length > 0 ? (
              <div className="stack">
                {achievements.map((item) => (
                  <article
                    key={item.achievement_id}
                    className="option-card stack"
                  >
                    <div className="panel-heading">
                      <div>
                        <h3>{item.achievement_title}</h3>
                        <p className="field-hint">
                          Semester {item.semester_number}
                          {" · "}
                          {item.achievement_category}
                        </p>
                      </div>

                      <StatusBadge status={item.verification_status} />
                    </div>

                    <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                      {item.description}
                    </p>

                    <dl className="detail-list">
                      {item.achievement_date ? (
                        <div>
                          <dt>Achievement date</dt>
                          <dd>{formatDate(item.achievement_date)}</dd>
                        </div>
                      ) : null}

                      {item.issuing_organization ? (
                        <div>
                          <dt>Issuing organization</dt>
                          <dd>{item.issuing_organization}</dd>
                        </div>
                      ) : null}

                      <div>
                        <dt>Submitted</dt>
                        <dd>{formatDateTime(item.created_at)}</dd>
                      </div>
                    </dl>

                    {item.proctor_feedback ? (
                      <div>
                        <h4>Proctor feedback</h4>
                        <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                          {item.proctor_feedback}
                        </p>
                      </div>
                    ) : null}

                    {item.attachment_path ? (
                      <div>
                        <button
                          type="button"
                          className="button button-quiet"
                          onClick={() =>
                            handleDownload("achievement", item)
                          }
                          disabled={Boolean(downloadingKey)}
                        >
                          {downloadingKey ===
                          `achievement-${item.achievement_id}`
                            ? "Downloading..."
                            : "Download certificate"}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {activeSection === "activities" ? (
        <div className="stack">
          <section className="panel stack">
            <div>
              <h2>Submit Activity</h2>
              <p>
                Record your activities and optionally attach a certificate
                or supporting document.
              </p>
            </div>

            <form className="form" onSubmit={handleActivitySubmit}>
              <label>
                Activity title
                <input
                  type="text"
                  name="activityTitle"
                  maxLength={200}
                  placeholder="Enter activity title"
                  required
                />
              </label>

              <label>
                Category
                <input
                  type="text"
                  name="activityCategory"
                  maxLength={100}
                  placeholder="For example, Workshop, Sports, Cultural"
                  required
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  rows={4}
                  placeholder="Describe your participation or activity"
                  required
                />
              </label>

              <label>
                Activity date (optional)
                <input type="date" name="activityDate" />
              </label>

              <label>
                Organization name (optional)
                <input
                  type="text"
                  name="organizationName"
                  maxLength={200}
                  placeholder="Organization or institution name"
                />
              </label>

              <label>
                Event type (optional)
                <select name="eventType" defaultValue="">
                  <option value="">Select event type</option>
                  <option value="solo">Solo</option>
                  <option value="team">Team</option>
                </select>
              </label>

              <label>
                Event level (optional)
                <select name="eventLevel" defaultValue="">
                  <option value="">Select event level</option>
                  <option value="college">College</option>
                  <option value="state">State</option>
                  <option value="national">National</option>
                </select>
              </label>

              <label>
                Position / certification (optional)
                <input
                  type="text"
                  name="certificationPosition"
                  maxLength={255}
                  placeholder="For example, Winner, Participant, First Place"
                />
              </label>

              <label>
                Certificate (optional)
                <input
                  type="file"
                  name="certificate"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                />
                <span className="field-hint">
                  PDF, DOC or DOCX. Maximum file size: 5 MB.
                </span>
              </label>

              {activityFormError ? (
                <p className="form-error" role="alert">
                  {activityFormError}
                </p>
              ) : null}

              {activitySuccess ? (
                <p className="form-success" role="status">
                  {activitySuccess}
                </p>
              ) : null}

              <div className="row-actions">
                <button
                  type="submit"
                  className="button"
                  disabled={busyForm !== ""}
                >
                  {busyForm === "activity"
                    ? "Submitting..."
                    : "Submit activity"}
                </button>
              </div>
            </form>
          </section>

          <section className="panel stack">
            <div className="panel-heading">
              <div>
                <h2>My Activities</h2>
                <p>
                  View your submitted activities and their review status.
                </p>
              </div>

              <button
                type="button"
                className="button button-quiet"
                onClick={loadActivities}
                disabled={loadingActivities}
              >
                {loadingActivities ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {loadingActivities ? (
              <p className="muted">Loading activities...</p>
            ) : null}

            {!loadingActivities && activitiesError ? (
              <div className="stack">
                <p className="form-error">{activitiesError}</p>
                <div>
                  <button
                    type="button"
                    className="button"
                    onClick={loadActivities}
                  >
                    Try again
                  </button>
                </div>
              </div>
            ) : null}

            {!loadingActivities &&
            !activitiesError &&
            activities.length === 0 ? (
              <p className="form-note">
                You have not submitted any activities yet.
              </p>
            ) : null}

            {!loadingActivities &&
            !activitiesError &&
            activities.length > 0 ? (
              <div className="stack">
                {activities.map((item) => (
                  <article
                    key={item.activity_id}
                    className="option-card stack"
                  >
                    <div className="panel-heading">
                      <div>
                        <h3>{item.activity_title}</h3>
                        <p className="field-hint">
                          {item.activity_category}
                        </p>
                      </div>

                      <StatusBadge status={item.verification_status} />
                    </div>

                    <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                      {item.description}
                    </p>

                    <dl className="detail-list">
                      {item.activity_date ? (
                        <div>
                          <dt>Activity date</dt>
                          <dd>{formatDate(item.activity_date)}</dd>
                        </div>
                      ) : null}

                      {item.organization_name ? (
                        <div>
                          <dt>Organization</dt>
                          <dd>{item.organization_name}</dd>
                        </div>
                      ) : null}

                      {item.event_type ? (
                        <div>
                          <dt>Event type</dt>
                          <dd>{formatStatus(item.event_type)}</dd>
                        </div>
                      ) : null}

                      {item.event_level ? (
                        <div>
                          <dt>Event level</dt>
                          <dd>{formatStatus(item.event_level)}</dd>
                        </div>
                      ) : null}

                      {item.certification_position ? (
                        <div>
                          <dt>Position / certification</dt>
                          <dd>{item.certification_position}</dd>
                        </div>
                      ) : null}

                      <div>
                        <dt>Submitted</dt>
                        <dd>{formatDateTime(item.created_at)}</dd>
                      </div>
                    </dl>

                    {item.proctor_feedback ? (
                      <div>
                        <h4>Proctor feedback</h4>
                        <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>
                          {item.proctor_feedback}
                        </p>
                      </div>
                    ) : null}

                    {item.attachment_path ? (
                      <div>
                        <button
                          type="button"
                          className="button button-quiet"
                          onClick={() => handleDownload("activity", item)}
                          disabled={Boolean(downloadingKey)}
                        >
                          {downloadingKey === `activity-${item.activity_id}`
                            ? "Downloading..."
                            : "Download certificate"}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default StudentProctorBookPage;
