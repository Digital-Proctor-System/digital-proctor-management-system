import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { getFinalizedRegistrationYears } from "../../api/proctorAllocationApi";
import {
  getRegistrationYearDeletionPreview,
  deleteRegistrationYear,
} from "../../api/registrationYearApi";

import ProctorAllocationPanel from "./ProctorAllocationPanel";
import StudentImportPanel from "./StudentImportPanel";

import "./AdminRegistrationYearsPage.css";

const DELETION_COUNT_ITEMS = [
  { key: "students", label: "Student registrations" },
  {
    key: "studentsToDelete",
    label: "Students without another registration-year link",
  },
  {
    key: "studentsToPreserve",
    label: "Students linked to other registration years",
  },
  { key: "sections", label: "Sections" },
  { key: "groups", label: "Proctor groups" },
  { key: "groupMemberships", label: "Group memberships" },
  {
    key: "proctorGroupAssignments",
    label: "Proctor group assignments",
  },
  { key: "announcements", label: "Announcements" },
  { key: "attendanceUploads", label: "Attendance uploads" },
  { key: "attendanceRecords", label: "Attendance records" },
  {
    key: "attendanceEmailNotifications",
    label: "Attendance email notifications",
  },
  { key: "semesterRecords", label: "Semester records" },
  { key: "semesterSubjects", label: "Semester subjects" },
  { key: "subjectAssessments", label: "Subject assessments" },
  {
    key: "semesterProgression",
    label: "Semester progression records",
  },
  {
    key: "completionBatches",
    label: "Semester completion batches",
  },
  {
    key: "progressionDecisions",
    label: "Progression decisions",
  },
  { key: "surveySessions", label: "Survey sessions" },
  {
    key: "studentSurveySubmissions",
    label: "Student survey submissions",
  },
  { key: "surveyAnswers", label: "Survey answers" },
  { key: "parentInteractions", label: "Parent interactions" },
  { key: "proctorMeetings", label: "Proctor meetings" },
  {
    key: "proctorHodMeetings",
    label: "Proctor-HOD meetings",
  },
  { key: "achievements", label: "Achievements" },
  { key: "activities", label: "Activities" },
  { key: "clubDetails", label: "Club details" },
  { key: "placementRecords", label: "Placement records" },
  {
    key: "placementActivities",
    label: "Placement activities",
  },
  {
    key: "semesterAchievements",
    label: "Semester achievements",
  },
];

const DELETION_FILE_ITEMS = [
  {
    key: "announcementAttachments",
    label: "Announcement attachments",
  },
  {
    key: "achievementAttachments",
    label: "Achievement attachments",
  },
  {
    key: "activityAttachments",
    label: "Activity attachments",
  },
  {
    key: "placementAttachments",
    label: "Placement attachments",
  },
  {
    key: "personalPhotosToDelete",
    label: "Personal photos",
  },
  {
    key: "profilePhotosToDelete",
    label: "Profile photos",
  },
];

function AdminRegistrationYearsPage() {
  const [registrationYears, setRegistrationYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [pageNotice, setPageNotice] = useState("");

  const [deletionPreviewState, setDeletionPreviewState] = useState({
    status: "closed",
    intakeId: null,
    preview: null,
    message: "",
  });

  const [deletionConfirmation, setDeletionConfirmation] = useState("");
  const [deletionBusy, setDeletionBusy] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadRegistrationYears() {
      try {
        setLoading(true);
        setError("");

        const response = await getFinalizedRegistrationYears();

        const years = response.data?.registrationYears;

        if (!Array.isArray(years)) {
          throw new Error("Unexpected registration year response.");
        }

        if (!ignore) {
          setRegistrationYears(years);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            getErrorMessage(
              err,
              "Unable to load registration years."
            )
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadRegistrationYears();

    return () => {
      ignore = true;
    };
  }, [reload]);

  async function handleOpenDeletionPreview(year) {
    setPageNotice("");
    setDeletionConfirmation("");

    setDeletionPreviewState({
      status: "loading",
      intakeId: year.intakeId,
      preview: null,
      message: "",
    });

    try {
      const response = await getRegistrationYearDeletionPreview(
        year.intakeId
      );

      const preview = response.data?.data;

      if (!preview?.intake || !preview?.counts) {
        throw new Error("Unexpected deletion preview response.");
      }

      setDeletionPreviewState({
        status: "ready",
        intakeId: year.intakeId,
        preview,
        message: "",
      });
    } catch (err) {
      setDeletionPreviewState({
        status: "error",
        intakeId: year.intakeId,
        preview: null,
        message: getErrorMessage(
          err,
          "Unable to load registration year deletion preview."
        ),
      });
    }
  }

  function handleCloseDeletionPreview() {
    if (deletionBusy) {
      return;
    }

    setDeletionPreviewState({
      status: "closed",
      intakeId: null,
      preview: null,
      message: "",
    });

    setDeletionConfirmation("");
  }

  async function handleDeleteRegistrationYear() {
    const preview = deletionPreviewState.preview;

    if (!preview?.intake || deletionBusy) {
      return;
    }

    const expectedConfirmation =
      `delete ${preview.intake.academicYear}`;

    if (deletionConfirmation.trim() !== expectedConfirmation) {
      return;
    }

    setDeletionBusy(true);

    try {
      const response = await deleteRegistrationYear(
        deletionPreviewState.intakeId,
        deletionConfirmation
      );

      setPageNotice(
        response.data?.message ||
          `Registration year ${preview.intake.academicYear} deleted successfully.`
      );

      setDeletionPreviewState({
        status: "closed",
        intakeId: null,
        preview: null,
        message: "",
      });

      setDeletionConfirmation("");

      // Reload the registration year cards after successful deletion.
      setReload((count) => count + 1);
    } catch (err) {
      setDeletionPreviewState((previous) => ({
        ...previous,
        message: getErrorMessage(
          err,
          "Unable to delete registration year."
        ),
      }));
    } finally {
      setDeletionBusy(false);
    }
  }

  const preview = deletionPreviewState.preview;

  const expectedConfirmation = preview?.intake?.academicYear
    ? `delete ${preview.intake.academicYear}`
    : "";

  return (
    <div className="admin-registration-years-page">
      <section className="registration-year-import-section">
        <StudentImportPanel />
      </section>

      <section className="registration-years-section">
        <div className="registration-years-heading">
          <div>
            <h1>Registration Years</h1>
            <p>
              View finalized registration years, student counts,
              and current semester progress.
            </p>
          </div>
        </div>

        {pageNotice ? (
          <p className="registration-years-success" role="status">
            {pageNotice}
          </p>
        ) : null}

        {loading ? (
          <p className="registration-years-message">
            Loading registration years...
          </p>
        ) : error ? (
          <p className="registration-years-error">{error}</p>
        ) : registrationYears.length === 0 ? (
          <p className="registration-years-message">
            No finalized registration years found.
          </p>
        ) : (
          <div className="registration-years-grid">
            {registrationYears.map((year) => (
              <article
                className="registration-year-card"
                key={year.intakeId}
              >
                <div className="registration-year-card-header">
                  <h2>{year.academicYear}</h2>
                  <span>
                    {year.totalStudents} students
                  </span>
                </div>

                <div className="registration-year-current-semester">
                  <span>Most common current semester</span>
                  <strong>
                    {year.currentSemester
                      ? `Semester ${year.currentSemester}`
                      : "Not initialized"}
                  </strong>
                </div>

                {year.semesters.length > 0 ? (
                  <div className="registration-year-semesters">
                    <h3>Semester-wise distribution</h3>

                    {year.semesters.map((semester) => (
                      <div
                        className="registration-year-semester-row"
                        key={semester.semesterNumber}
                      >
                        <span>
                          Semester {semester.semesterNumber}
                        </span>
                        <strong>
                          {semester.studentCount} students
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="registration-year-no-semesters">
                    Semester progression has not been initialized
                    for these students.
                  </p>
                )}

                <div className="registration-year-card-actions">
                  <button
                    type="button"
                    className="registration-year-delete-button"
                    onClick={() => handleOpenDeletionPreview(year)}
                    disabled={deletionBusy}
                  >
                    Delete Registration Year
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Registration year deletion preview and confirmation */}
        {deletionPreviewState.status !== "closed" ? (
          <div className="registration-year-delete-backdrop">
            <section
              className="registration-year-delete-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="registration-year-delete-title"
            >
              <div className="registration-year-delete-heading">
                <div>
                  <h2 id="registration-year-delete-title">
                    Delete Registration Year
                  </h2>
                  <p>
                    Review the affected records before confirming.
                  </p>
                </div>

                <button
                  type="button"
                  className="registration-year-delete-close"
                  onClick={handleCloseDeletionPreview}
                  disabled={deletionBusy}
                  aria-label="Close deletion preview"
                >
                  ×
                </button>
              </div>

              {deletionPreviewState.status === "loading" ? (
                <p role="status">
                  Loading deletion preview...
                </p>
              ) : null}

              {deletionPreviewState.status === "error" ? (
                <div>
                  <p className="registration-years-error">
                    {deletionPreviewState.message}
                  </p>

                  <button
                    type="button"
                    className="button"
                    onClick={handleCloseDeletionPreview}
                  >
                    Close
                  </button>
                </div>
              ) : null}

              {deletionPreviewState.status === "ready" && preview ? (
                <>
                  <div className="registration-year-delete-warning">
                    <strong>
                      Permanent deletion
                    </strong>
                    <p>
                      You are about to permanently delete registration
                      year{" "}
                      <strong>{preview.intake.academicYear}</strong>{" "}
                      and its associated records. This action cannot
                      be undone.
                    </p>
                  </div>

                  <div className="registration-year-delete-section">
                    <h3>Affected database records</h3>

                    <dl className="registration-year-delete-count-grid">
                      {DELETION_COUNT_ITEMS.map((item) => (
                        <div key={item.key}>
                          <dt>{item.label}</dt>
                          <dd>
                            {Number(
                              preview.counts[item.key] || 0
                            ).toLocaleString("en-IN")}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="registration-year-delete-section">
                    <h3>Uploaded files affected</h3>

                    <dl className="registration-year-delete-count-grid">
                      {DELETION_FILE_ITEMS.map((item) => (
                        <div key={item.key}>
                          <dt>{item.label}</dt>
                          <dd>
                            {Number(
                              preview.files?.[item.key] || 0
                            ).toLocaleString("en-IN")}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="registration-year-delete-preserved">
                    <h3>Data that will be preserved</h3>

                    <p>
                      Student accounts associated with other
                      registration years will be preserved.
                    </p>

                    <p>
                      Survey templates, survey questions, Admin
                      accounts and Proctor accounts will be preserved.
                    </p>

                    <p>
                      Student accounts in other registration years:
                      {" "}
                      <strong>
                        {Number(
                          preview.preservedData
                            ?.studentAccountsInOtherRegistrationYears || 0
                        )}
                      </strong>
                    </p>
                  </div>

                  <div className="registration-year-delete-confirmation">
                    <label htmlFor="registration-year-delete-confirmation">
                      To confirm, type exactly:
                      <strong>{expectedConfirmation}</strong>
                    </label>

                    <input
                      id="registration-year-delete-confirmation"
                      type="text"
                      value={deletionConfirmation}
                      onChange={(event) =>
                        setDeletionConfirmation(event.target.value)
                      }
                      placeholder={expectedConfirmation}
                      autoComplete="off"
                      disabled={deletionBusy}
                    />
                  </div>

                  {deletionPreviewState.message ? (
                    <p
                      className="registration-years-error"
                      role="alert"
                    >
                      {deletionPreviewState.message}
                    </p>
                  ) : null}

                  <div className="registration-year-delete-actions">
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={handleCloseDeletionPreview}
                      disabled={deletionBusy}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="registration-year-confirm-delete-button"
                      onClick={handleDeleteRegistrationYear}
                      disabled={
                        deletionBusy ||
                        deletionConfirmation.trim() !==
                          expectedConfirmation
                      }
                    >
                      {deletionBusy
                        ? "Deleting..."
                        : "Permanently Delete Registration Year"}
                    </button>
                  </div>
                </>
              ) : null}
            </section>
          </div>
        ) : null}
      </section>

      <section className="registration-year-allocation-section">
        <div className="registration-year-allocation-heading">
          <h2>Student and Proctor Allocation</h2>
          <p>
            Assign Proctors to sections and manage existing
            allocations and handovers.
          </p>
        </div>

        <ProctorAllocationPanel />
      </section>
    </div>
  );
}

export default AdminRegistrationYearsPage;
