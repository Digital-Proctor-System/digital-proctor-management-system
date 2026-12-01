import { useMemo, useRef, useState } from "react";
import {
  previewAdminAttendance,
  uploadAdminAttendance,
} from "../../api/attendanceApi";
import { getErrorMessage } from "../../api/client";

const REGISTRATION_YEAR_PATTERN = /^\d{4}-\d{2}$/;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const VALID_SCOPES = [
  { value: "all_sections", label: "All Sections" },
  { value: "specific_section", label: "Specific Section" },
];

function fileExtension(fileName) {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

function displayValue(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }

  return String(value);
}

function formatPercentage(attended, conducted) {
  const total = Number(conducted);
  const present = Number(attended);

  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(present)) {
    return { label: "—", isLow: false };
  }

  const pct = (present / total) * 100;
  return {
    label: `${pct.toFixed(1)}%`,
    isLow: pct < 75,
  };
}

function groupRecordsBySection(preview) {
  const bySection = new Map();

  (preview?.records || []).forEach((record) => {
    const section = record.section || "Unspecified";

    if (!bySection.has(section)) {
      bySection.set(section, []);
    }

    bySection.get(section).push(record);
  });

  const sectionMeta = new Map(
    (preview?.sections || []).map((item) => [item.section, item])
  );

  const ordered = [];
  const seen = new Set();

  (preview?.sections || []).forEach((item) => {
    seen.add(item.section);
    ordered.push({
      section: item.section,
      subjects: item.subjects || [],
      studentCount: item.studentCount ?? (bySection.get(item.section)?.length || 0),
      records: bySection.get(item.section) || [],
    });
  });

  [...bySection.keys()]
    .filter((section) => !seen.has(section))
    .sort((left, right) => left.localeCompare(right))
    .forEach((section) => {
      const records = bySection.get(section) || [];
      const meta = sectionMeta.get(section);
      ordered.push({
        section,
        subjects: meta?.subjects || records[0]?.subjects || [],
        studentCount: records.length,
        records,
      });
    });

  return ordered;
}

function AdminAttendancePage() {
  const fileInputRef = useRef(null);

  const [registrationYear, setRegistrationYear] = useState("");
  const [uploadScope, setUploadScope] = useState("all_sections");
  const [section, setSection] = useState("");
  const [file, setFile] = useState(null);

  const [preview, setPreview] = useState(null);
  const [previewMessage, setPreviewMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploadOutcome, setUploadOutcome] = useState(null);
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const cleanYear = registrationYear.trim();
  const cleanSection = section.trim().toUpperCase();
  const yearIsValid = REGISTRATION_YEAR_PATTERN.test(cleanYear);
  const scopeIsValid = VALID_SCOPES.some((item) => item.value === uploadScope);
  const sectionRequired = uploadScope === "specific_section";

  const sectionGroups = useMemo(
    () => (preview ? groupRecordsBySection(preview) : []),
    [preview]
  );

  const validationErrors = preview?.validationErrors || [];
  const canUpload =
    Boolean(preview) &&
    preview.canUpload === true &&
    !uploadOutcome &&
    busyAction === "";

  function resetPreviewAndOutcome() {
    setPreview(null);
    setPreviewMessage("");
    setConfirmOpen(false);
    setUploadOutcome(null);
    setError("");
  }

  function validateFormInputs() {
    if (!yearIsValid) {
      return "Please enter a valid registration year in YYYY-YY format (for example, 2025-26).";
    }

    if (!scopeIsValid) {
      return "Please select All Sections or Specific Section.";
    }

    if (sectionRequired && !cleanSection) {
      return "Please enter a section when uploading a specific section.";
    }

    if (!file) {
      return "Please select an Excel attendance spreadsheet (.xlsx or .xls).";
    }

    const extension = fileExtension(file.name);

    if (extension !== ".xlsx" && extension !== ".xls") {
      return "Only Excel files (.xlsx and .xls) are allowed.";
    }

    if (file.size > MAX_FILE_BYTES) {
      return "File size exceeds the 5 MB limit.";
    }

    return "";
  }

  function handleFileChange(event) {
    const nextFile = event.target.files?.[0] || null;
    setFile(nextFile);
    resetPreviewAndOutcome();
  }

  function handleClearFile() {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    resetPreviewAndOutcome();
  }

  async function handlePreview(event) {
    event.preventDefault();
    resetPreviewAndOutcome();

    const validationError = validateFormInputs();

    if (validationError) {
      setError(validationError);
      return;
    }

    setBusyAction("preview");

    try {
      const response = await previewAdminAttendance({
        file,
        registrationYear: cleanYear,
        uploadScope,
        section: sectionRequired ? cleanSection : "",
      });

      setPreview(response.data?.preview || null);
      setPreviewMessage(
        response.data?.message ||
          "Attendance spreadsheet preview generated successfully."
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to preview the attendance spreadsheet. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleConfirmUpload() {
    if (!canUpload) {
      return;
    }

    const validationError = validateFormInputs();

    if (validationError) {
      setError(validationError);
      setConfirmOpen(false);
      return;
    }

    setBusyAction("upload");
    setError("");

    try {
      const response = await uploadAdminAttendance({
        file,
        registrationYear: cleanYear,
        uploadScope,
        section: sectionRequired ? cleanSection : "",
      });

      setUploadOutcome({
        message: response.data?.message || "Attendance uploaded successfully.",
        result: response.data?.result || null,
        notifications: response.data?.notifications || null,
      });
      setConfirmOpen(false);
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to upload attendance records. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>Upload attendance</h2>
        <p>
          Select a finalized registration year, upload scope, and an Excel
          attendance register (.xlsx or .xls, up to 5 MB). Preview and verify
          all student records before confirming the upload.
        </p>

        <form className="form" onSubmit={handlePreview}>
          <div className="option-grid">
            <label>
              Registration year
              <input
                type="text"
                name="registrationYear"
                inputMode="numeric"
                placeholder="2025-26"
                value={registrationYear}
                onChange={(event) => {
                  setRegistrationYear(event.target.value);
                  resetPreviewAndOutcome();
                }}
                required
              />
              <span className="field-hint">
                Use YYYY-YY, for example 2025-26.
              </span>
            </label>

            <label>
              Upload scope
              <select
                name="uploadScope"
                value={uploadScope}
                onChange={(event) => {
                  setUploadScope(event.target.value);
                  resetPreviewAndOutcome();
                }}
              >
                {VALID_SCOPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Choose whether the workbook covers all sections or a single
                section sheet.
              </span>
            </label>
          </div>

          {sectionRequired ? (
            <label>
              Section
              <input
                type="text"
                name="section"
                placeholder="A"
                value={section}
                onChange={(event) => {
                  setSection(event.target.value);
                  resetPreviewAndOutcome();
                }}
                required
              />
              <span className="field-hint">
                The uploaded workbook must contain only this section.
              </span>
            </label>
          ) : null}

          <label>
            Attendance spreadsheet
            <input
              ref={fileInputRef}
              type="file"
              name="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={handleFileChange}
              required
            />
            <span className="field-hint">
              Excel (.xlsx or .xls), maximum 5 MB.
            </span>
          </label>

          <div className="row-actions">
            <button
              type="submit"
              className="button"
              disabled={busyAction !== ""}
            >
              {busyAction === "preview"
                ? "Checking spreadsheet..."
                : "Preview attendance"}
            </button>

            {file ? (
              <button
                type="button"
                className="button button-quiet"
                onClick={handleClearFile}
                disabled={busyAction !== ""}
              >
                Clear file
              </button>
            ) : null}
          </div>
        </form>

        {error ? <p className="form-error form-gap">{error}</p> : null}

        {!file && !preview && !error ? (
          <p className="form-note form-gap">
            No spreadsheet selected yet. Choose an attendance Excel file and
            click <strong>Preview attendance</strong> to inspect records before
            uploading.
          </p>
        ) : null}
      </section>

      {preview ? (
        <section className="panel stack">
          <div>
            <h2>Attendance preview</h2>
            <p className={preview.canUpload ? "form-success" : "form-warning"}>
              {preview.canUpload
                ? previewMessage
                : "Preview completed with validation errors. Correct the errors before uploading."}
            </p>
          </div>

          <div className="stat-grid">
            <div className="stat-card">
              <strong>{displayValue(preview.registrationYear)}</strong>
              <span>Registration year</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.academicYear)}</strong>
              <span>Sheet academic year</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.semesterNumber)}</strong>
              <span>Semester</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.attendanceAsOnDate)}</strong>
              <span>Attendance as on</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.sections?.length ?? 0)}</strong>
              <span>Sections</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.totalStudents ?? 0)}</strong>
              <span>Total students</span>
            </div>
          </div>

          <div>
            <h3>Validation status</h3>
            {validationErrors.length === 0 ? (
              <p className="field-hint">
                No validation errors. All students and active semester attempts
                matched.
              </p>
            ) : (
              <ul className="issue-list">
                {validationErrors.map((issue, index) => (
                  <li key={`${index}-${issue}`}>
                    <strong>Validation error {index + 1}</strong>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3>Student attendance preview</h3>
            <p className="field-hint">
              Subjects below 75% attendance are highlighted. Parent email
              notifications are triggered only after explicit upload
              confirmation.
            </p>

            {sectionGroups.length === 0 ? (
              <p className="field-hint">
                No student attendance records were returned in the preview.
              </p>
            ) : (
              <div className="stack">
                {sectionGroups.map((group) => (
                  <details
                    key={group.section}
                    className="group-card"
                    open={sectionGroups.length === 1}
                  >
                    <summary>
                      {`Section ${group.section}`}
                      <span className="field-hint">
                        {`${group.studentCount} student${
                          group.studentCount === 1 ? "" : "s"
                        } · ${group.subjects.length} subject${
                          group.subjects.length === 1 ? "" : "s"
                        }`}
                      </span>
                    </summary>

                    {group.records.length === 0 ? (
                      <p className="field-hint form-gap">
                        No student rows in this section.
                      </p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>USN</th>
                              <th>Student Name</th>
                              {group.subjects.map((subject) => (
                                <th
                                  key={subject.subjectCode}
                                  title={subject.subjectName || subject.subjectCode}
                                >
                                  {subject.subjectCode}
                                  {subject.classesConducted != null
                                    ? ` (/${subject.classesConducted})`
                                    : ""}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {group.records.map((record) => {
                              const subjectMap = new Map(
                                (record.subjects || []).map((item) => [
                                  item.subjectCode,
                                  item,
                                ])
                              );

                              return (
                                <tr key={`${group.section}-${record.usn}`}>
                                  <td>{displayValue(record.usn)}</td>
                                  <td>{displayValue(record.fullName)}</td>
                                  {group.subjects.map((subject) => {
                                    const entry = subjectMap.get(
                                      subject.subjectCode
                                    );

                                    if (!entry) {
                                      return (
                                        <td key={subject.subjectCode}>—</td>
                                      );
                                    }

                                    const pct = formatPercentage(
                                      entry.classesAttended,
                                      entry.classesConducted
                                    );

                                    return (
                                      <td key={subject.subjectCode}>
                                        <span>
                                          {displayValue(entry.classesAttended)} /{" "}
                                          {displayValue(entry.classesConducted)}
                                        </span>{" "}
                                        <span
                                          className={`badge ${
                                            pct.isLow
                                              ? "badge-invalid"
                                              : "badge-valid"
                                          }`}
                                        >
                                          {pct.label}
                                        </span>
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </details>
                ))}
              </div>
            )}
          </div>

          {uploadOutcome ? (
            <div className="result-block">
              <p className="form-success">{uploadOutcome.message}</p>

              {uploadOutcome.result ? (
                <dl className="detail-list">
                  <div>
                    <dt>Upload ID</dt>
                    <dd>{displayValue(uploadOutcome.result.uploadId)}</dd>
                  </div>
                  <div>
                    <dt>Students processed</dt>
                    <dd>
                      {displayValue(uploadOutcome.result.studentsProcessed)}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {uploadOutcome.notifications ? (
                <div>
                  <h3>Parent email notification summary</h3>
                  <div className="stat-grid form-gap">
                    <div className="stat-card">
                      <strong>
                        {displayValue(
                          uploadOutcome.notifications.studentsIdentified
                        )}
                      </strong>
                      <span>Students below 75%</span>
                    </div>
                    <div className="stat-card">
                      <strong>
                        {displayValue(uploadOutcome.notifications.emailsSent)}
                      </strong>
                      <span>Emails sent</span>
                    </div>
                    <div className="stat-card">
                      <strong>
                        {displayValue(uploadOutcome.notifications.emailsFailed)}
                      </strong>
                      <span>Emails failed</span>
                    </div>
                    <div className="stat-card">
                      <strong>
                        {displayValue(
                          uploadOutcome.notifications.missingParentEmail
                        )}
                      </strong>
                      <span>Missing parent email</span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="form-warning">
                  Attendance was saved, but the parent email notification
                  summary was not returned.
                </p>
              )}
            </div>
          ) : (
            <div className="stack">
              {preview.canUpload !== true ? (
                <p className="form-warning">
                  Upload remains unavailable until all validation errors are
                  resolved.
                </p>
              ) : confirmOpen ? (
                <div className="option-card">
                  <h3>Confirm attendance upload</h3>
                  <p className="field-hint">
                    You are about to save Semester{" "}
                    {displayValue(preview.semesterNumber)} attendance (as on{" "}
                    {displayValue(preview.attendanceAsOnDate)}) for{" "}
                    <strong>{displayValue(preview.totalStudents)}</strong>{" "}
                    students in registration year{" "}
                    <strong>{cleanYear}</strong>
                    {sectionRequired ? `, Section ${cleanSection}` : " (All Sections)"}.
                    Parent alert emails will be sent for subjects below 75%.
                  </p>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={handleConfirmUpload}
                      disabled={!canUpload}
                    >
                      {busyAction === "upload"
                        ? "Uploading attendance..."
                        : "Confirm and upload"}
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
              ) : (
                <div className="row-actions">
                  <button
                    type="button"
                    className="button"
                    onClick={() => setConfirmOpen(true)}
                    disabled={!canUpload}
                  >
                    Proceed to upload
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

export default AdminAttendancePage;
