import { useRef, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { previewAdminMarks, uploadAdminMarks } from "../../api/marksApi";

const REGISTRATION_YEAR_PATTERN = /^\d{4}-\d{2}$/;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ASSESSMENT_TYPES = [
  { value: "IA1", label: "IA1 (Internal Assessment 1)" },
  { value: "IA2", label: "IA2 (Internal Assessment 2)" },
  { value: "IA3", label: "IA3 (Internal Assessment 3)" },
  { value: "SEE", label: "SEE (Semester End Examination)" },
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

function formatValidationIssue(issue) {
  if (typeof issue === "string") {
    return { title: "Validation error", message: issue };
  }

  if (issue && typeof issue === "object") {
    return {
      title: issue.usn ? `USN ${issue.usn}` : "Validation error",
      message: issue.message || "Invalid record.",
    };
  }

  return { title: "Validation error", message: "Invalid record." };
}

function renderMarkCell(subjectEntry) {
  if (!subjectEntry) {
    return "—";
  }

  if (subjectEntry.status === "absent") {
    return <span className="badge badge-warning">AB (Absent)</span>;
  }

  if (subjectEntry.status === "marked" && subjectEntry.marks !== null && subjectEntry.marks !== undefined) {
    return <span>{String(subjectEntry.marks)}</span>;
  }

  return "—";
}

function AdminMarksPage() {
  const fileInputRef = useRef(null);

  const [registrationYear, setRegistrationYear] = useState("");
  const [section, setSection] = useState("");
  const [assessmentType, setAssessmentType] = useState("IA1");
  const [file, setFile] = useState(null);

  const [preview, setPreview] = useState(null);
  const [previewMessage, setPreviewMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploadOutcome, setUploadOutcome] = useState(null);
  const [uploadFailureDetails, setUploadFailureDetails] = useState({
    errors: [],
    warnings: [],
  });
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const cleanYear = registrationYear.trim();
  const cleanSection = section.trim().toUpperCase();
  const yearIsValid = REGISTRATION_YEAR_PATTERN.test(cleanYear);
  const assessmentIsValid = ASSESSMENT_TYPES.some(
    (item) => item.value === assessmentType
  );

  const subjects = preview?.subjects || [];
  const records = preview?.records || [];
  const validationErrors = preview?.validationErrors || [];
  const warnings = preview?.warnings || [];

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
    setUploadFailureDetails({ errors: [], warnings: [] });
    setError("");
  }

  function validateFormInputs() {
    if (!yearIsValid) {
      return "Please enter a valid registration year in YYYY-YY format (for example, 2024-25).";
    }

    if (!cleanSection) {
      return "Please enter a section.";
    }

    if (!assessmentIsValid) {
      return "Please select IA1, IA2, IA3, or SEE.";
    }

    if (!file) {
      return "Please select an Excel marks spreadsheet (.xlsx or .xls).";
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
      const response = await previewAdminMarks({
        file,
        registrationYear: cleanYear,
        section: cleanSection,
        assessmentType,
      });

      setPreview(response.data?.preview || null);
      setPreviewMessage(
        response.data?.message ||
          "Marks spreadsheet preview generated successfully."
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to preview the marks spreadsheet. Please try again."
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
    setUploadFailureDetails({ errors: [], warnings: [] });

    try {
      const response = await uploadAdminMarks({
        file,
        registrationYear: cleanYear,
        section: cleanSection,
        assessmentType,
      });

      setUploadOutcome({
        message: response.data?.message || "Marks uploaded successfully.",
        uploadSummary: response.data?.uploadSummary || null,
      });
      setConfirmOpen(false);
    } catch (requestError) {
      const data = requestError?.response?.data;
      setUploadFailureDetails({
        errors: Array.isArray(data?.validationErrors)
          ? data.validationErrors
          : [],
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
      });
      setError(
        getErrorMessage(
          requestError,
          "Unable to upload marks records. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>Upload marks</h2>
        <p>
          Select a finalized registration year, section, assessment type (IA1,
          IA2, IA3, or SEE), and an Excel marks spreadsheet (.xlsx or .xls, up
          to 5 MB). Preview and verify student marks before confirming upload.
        </p>

        <form className="form" onSubmit={handlePreview}>
          <div className="option-grid">
            <label>
              Registration year
              <input
                type="text"
                name="registrationYear"
                inputMode="numeric"
                placeholder="2024-25"
                value={registrationYear}
                onChange={(event) => {
                  setRegistrationYear(event.target.value);
                  resetPreviewAndOutcome();
                }}
                required
              />
              <span className="field-hint">
                Use YYYY-YY, for example 2024-25.
              </span>
            </label>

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
                Must match the section in the uploaded spreadsheet.
              </span>
            </label>
          </div>

          <div className="option-grid">
            <label>
              Assessment type
              <select
                name="assessmentType"
                value={assessmentType}
                onChange={(event) => {
                  setAssessmentType(event.target.value);
                  resetPreviewAndOutcome();
                }}
              >
                {ASSESSMENT_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Only the selected assessment column is updated.
              </span>
            </label>

            <label>
              Marks spreadsheet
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
          </div>

          <div className="row-actions">
            <button
              type="submit"
              className="button"
              disabled={busyAction !== ""}
            >
              {busyAction === "preview"
                ? "Checking spreadsheet..."
                : "Preview marks"}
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

        {uploadFailureDetails.warnings.length > 0 ? (
          <div className="stack form-gap">
            {uploadFailureDetails.warnings.map((warning, index) => (
              <p key={`${index}-${warning}`} className="form-warning">
                {warning}
              </p>
            ))}
          </div>
        ) : null}

        {uploadFailureDetails.errors.length > 0 ? (
          <ul className="issue-list form-gap">
            {uploadFailureDetails.errors.map((issue, index) => {
              const formatted = formatValidationIssue(issue);
              return (
                <li key={`${index}-${formatted.title}-${formatted.message}`}>
                  <strong>{formatted.title}</strong>
                  <span>{formatted.message}</span>
                </li>
              );
            })}
          </ul>
        ) : null}

        {!file && !preview && !error ? (
          <p className="form-note form-gap">
            No spreadsheet selected yet. Choose an Excel marks sheet and click{" "}
            <strong>Preview marks</strong> to inspect subject scores before
            uploading.
          </p>
        ) : null}
      </section>

      {preview ? (
        <section className="panel stack">
          <div>
            <h2>Marks preview</h2>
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
              <strong>{displayValue(preview.section)}</strong>
              <span>Section</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.semesterNumber)}</strong>
              <span>Semester</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.assessmentType)}</strong>
              <span>Assessment type</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.totalStudents ?? 0)}</strong>
              <span>Total students</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.validStudents ?? 0)}</strong>
              <span>Valid students</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(preview.invalidStudents ?? 0)}</strong>
              <span>Invalid students</span>
            </div>
            <div className="stat-card">
              <strong>{displayValue(subjects.length)}</strong>
              <span>Subjects</span>
            </div>
          </div>

          {subjects.length > 0 ? (
            <div>
              <h3>Detected subjects</h3>
              <ul className="issue-list">
                {subjects.map((subject) => (
                  <li key={subject.subjectCode}>
                    <strong>{displayValue(subject.subjectCode)}</strong>
                    <span>{displayValue(subject.subjectName)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {warnings.length > 0 ? (
            <div className="stack">
              <h3>Warnings</h3>
              {warnings.map((warning, index) => (
                <p key={`${index}-${warning}`} className="form-warning">
                  {warning}
                </p>
              ))}
            </div>
          ) : null}

          <div>
            <h3>Validation status</h3>
            {validationErrors.length === 0 ? (
              <p className="field-hint">
                No validation errors. Every student matched an active semester
                record in the selected registration year and section.
              </p>
            ) : (
              <ul className="issue-list">
                {validationErrors.map((issue, index) => {
                  const formatted = formatValidationIssue(issue);
                  return (
                    <li key={`${index}-${formatted.title}-${formatted.message}`}>
                      <strong>{formatted.title}</strong>
                      <span>{formatted.message}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <h3>Student marks preview</h3>
            <p className="field-hint">
              Blank or AB cells are marked as{" "}
              <span className="badge badge-warning">AB (Absent)</span>. Numeric{" "}
              <strong>0</strong> is shown as a valid score.
            </p>

            {records.length === 0 ? (
              <p className="field-hint">
                No valid student marks records were returned in the preview.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>USN</th>
                      <th>Student Name</th>
                      <th>Attempt</th>
                      {subjects.map((subject) => (
                        <th
                          key={subject.subjectCode}
                          title={subject.subjectName || subject.subjectCode}
                        >
                          {subject.subjectCode}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((student) => {
                      const subjectMap = new Map(
                        (student.subjects || []).map((item) => [
                          item.subjectCode,
                          item,
                        ])
                      );

                      return (
                        <tr
                          key={`${student.intakeStudentId ?? student.usn}-${student.semesterRecordId ?? ""}`}
                        >
                          <td>{displayValue(student.usn)}</td>
                          <td>{displayValue(student.studentName)}</td>
                          <td>
                            {student.attemptType
                              ? `${student.attemptType} #${displayValue(
                                  student.attemptNumber
                                )}`
                              : "—"}
                          </td>
                          {subjects.map((subject) => (
                            <td key={subject.subjectCode}>
                              {renderMarkCell(
                                subjectMap.get(subject.subjectCode)
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {uploadOutcome ? (
            <div className="result-block">
              <p className="form-success">{uploadOutcome.message}</p>

              {uploadOutcome.uploadSummary ? (
                <dl className="detail-list">
                  <div>
                    <dt>Registration year</dt>
                    <dd>
                      {displayValue(uploadOutcome.uploadSummary.registrationYear)}
                    </dd>
                  </div>
                  <div>
                    <dt>Section</dt>
                    <dd>{displayValue(uploadOutcome.uploadSummary.section)}</dd>
                  </div>
                  <div>
                    <dt>Semester</dt>
                    <dd>
                      {displayValue(uploadOutcome.uploadSummary.semesterNumber)}
                    </dd>
                  </div>
                  <div>
                    <dt>Assessment type</dt>
                    <dd>
                      {displayValue(uploadOutcome.uploadSummary.assessmentType)}
                    </dd>
                  </div>
                  <div>
                    <dt>Students updated</dt>
                    <dd>
                      {displayValue(uploadOutcome.uploadSummary.studentsUpdated)}
                    </dd>
                  </div>
                  <div>
                    <dt>Subject records updated</dt>
                    <dd>
                      {displayValue(
                        uploadOutcome.uploadSummary.subjectRecordsUpdated
                      )}
                    </dd>
                  </div>
                </dl>
              ) : null}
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
                  <h3>Confirm marks upload</h3>
                  <p className="field-hint">
                    You are about to save{" "}
                    <strong>{displayValue(preview.assessmentType)}</strong>{" "}
                    marks for Semester{" "}
                    <strong>{displayValue(preview.semesterNumber)}</strong>,
                    Section <strong>{displayValue(preview.section)}</strong>,
                    registration year{" "}
                    <strong>{displayValue(preview.registrationYear)}</strong> (
                    <strong>{displayValue(preview.validStudents)}</strong>{" "}
                    valid students across{" "}
                    <strong>{displayValue(subjects.length)}</strong> subjects).
                    Other assessment scores will remain unchanged.
                  </p>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={handleConfirmUpload}
                      disabled={!canUpload}
                    >
                      {busyAction === "upload"
                        ? "Uploading marks..."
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

export default AdminMarksPage;
