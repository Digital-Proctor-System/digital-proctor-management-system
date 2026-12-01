import { useMemo, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  finalizeStudentImport,
  previewStudentImport,
} from "../../api/studentImportApi";

const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{2}$/;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const STUDENT_FIELDS = [
  ["usn", "USN"],
  ["fullName", "Name"],
  ["dateOfBirth", "Date of birth"],
  ["studentMobile", "Mobile"],
  ["email", "Email"],
  ["parentMobile", "Parent mobile"],
  ["parentEmail", "Parent email"],
  ["gender", "Gender"],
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

function sectionGroups(preview) {
  const records = [
    ...(preview.validRecords || []).map((record) => ({
      ...record,
      errors: [],
    })),
    ...(preview.invalidRecords || []),
  ];

  const bySection = new Map();

  records.forEach((record) => {
    const rawSection = record.student?.section;
    const section =
      typeof rawSection === "string" && rawSection.trim() !== ""
        ? rawSection.trim()
        : "No section";

    if (!bySection.has(section)) {
      bySection.set(section, []);
    }

    bySection.get(section).push(record);
  });

  bySection.forEach((list) => {
    list.sort((left, right) => left.rowNumber - right.rowNumber);
  });

  const ordered = [];
  const seen = new Set();

  (preview.sections || []).forEach((section) => {
    const name = String(section).trim();

    if (!name || seen.has(name) || !bySection.has(name)) {
      return;
    }

    seen.add(name);
    ordered.push({ section: name, records: bySection.get(name) });
  });

  [...bySection.keys()]
    .filter((section) => !seen.has(section))
    .sort((left, right) => left.localeCompare(right))
    .forEach((section) => {
      ordered.push({ section, records: bySection.get(section) });
    });

  return ordered;
}

function warningRecords(preview) {
  return [
    ...(preview.validRecords || []),
    ...(preview.invalidRecords || []),
  ]
    .filter((record) => (record.warnings || []).length > 0)
    .sort((left, right) => left.rowNumber - right.rowNumber);
}

function StudentTable({ records }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Row</th>
            <th>Status</th>
            {STUDENT_FIELDS.map(([key, label]) => (
              <th key={key}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const invalid = (record.errors || []).length > 0;
            const warnings = record.warnings || [];

            return (
              <tr key={record.recordId}>
                <td>{record.rowNumber}</td>
                <td>
                  <span className={invalid ? "badge badge-invalid" : "badge badge-valid"}>
                    {invalid ? "Invalid" : "Valid"}
                  </span>
                  {warnings.length > 0 ? (
                    <span className="badge badge-warning">
                      {warnings.length} warning{warnings.length === 1 ? "" : "s"}
                    </span>
                  ) : null}
                </td>
                {STUDENT_FIELDS.map(([key]) => (
                  <td key={key}>{displayValue(record.student?.[key])}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StudentImportPanel() {
  const [academicYear, setAcademicYear] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewMessage, setPreviewMessage] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState([]);
  const [busyAction, setBusyAction] = useState("");

  const groups = useMemo(
    () => (preview ? sectionGroups(preview) : []),
    [preview]
  );
  const warnings = useMemo(
    () => (preview ? warningRecords(preview) : []),
    [preview]
  );

  const year = academicYear.trim();
  const yearIsValid = ACADEMIC_YEAR_PATTERN.test(year);
  const summary = preview?.summary;
  const canFinalize =
    Boolean(preview) &&
    !result &&
    busyAction === "" &&
    yearIsValid &&
    summary?.invalidRows === 0 &&
    summary?.validRows > 0;

  function resetOutcome() {
    setPreview(null);
    setPreviewMessage("");
    setResult(null);
    setError("");
    setErrorDetails([]);
  }

  function handleFileChange(event) {
    const nextFile = event.target.files?.[0] || null;
    setFile(nextFile);
    resetOutcome();
  }

  async function handlePreview(event) {
    event.preventDefault();
    setError("");
    setErrorDetails([]);
    setResult(null);
    setPreview(null);
    setPreviewMessage("");

    if (!file) {
      setError("Select a CSV or XLSX spreadsheet.");
      return;
    }

    const extension = fileExtension(file.name);

    if (extension !== ".csv" && extension !== ".xlsx") {
      setError("Only CSV and XLSX files are allowed.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("File size exceeds the 5 MB limit.");
      return;
    }

    if (!yearIsValid) {
      setError("Invalid academic year format.");
      return;
    }

    setBusyAction("preview");

    try {
      const response = await previewStudentImport(file);
      setPreview(response.data?.data || null);
      setPreviewMessage(
        response.data?.message || "Student spreadsheet validated successfully."
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to preview the spreadsheet. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleFinalize() {
    if (!canFinalize) {
      return;
    }

    setBusyAction("finalize");
    setError("");
    setErrorDetails([]);

    try {
      const students = (preview.validRecords || []).map(
        (record) => record.student
      );
      const response = await finalizeStudentImport(year, students);
      setResult({
        message:
          response.data?.message ||
          "Student registration finalized successfully.",
        data: response.data?.data || null,
      });
    } catch (requestError) {
      const details = requestError?.response?.data?.details;
      setErrorDetails(Array.isArray(details) ? details : []);
      setError(
        getErrorMessage(
          requestError,
          "Unable to finalize the student import. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  const invalidRecords = preview?.invalidRecords || [];

  return (
    <section className="panel">
      <h2>Import students</h2>
      <p>
        Upload one CSV or XLSX spreadsheet, check the preview, then finalize
        the academic year. USN, date of birth, and section are required. Other
        missing fields are warnings. A blank cell keeps existing information
        for a student already registered under that USN.
      </p>

      <form className="form" onSubmit={handlePreview}>
        <label>
          Academic year
          <input
            type="text"
            name="academicYear"
            inputMode="numeric"
            placeholder="2025-26"
            value={academicYear}
            onChange={(event) => {
              setAcademicYear(event.target.value);
              setError("");
              setErrorDetails([]);
            }}
            required
          />
          <span className="field-hint">Use YYYY-YY, for example 2025-26.</span>
        </label>

        <label>
          Student spreadsheet
          <input
            type="file"
            name="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            required
          />
          <span className="field-hint">CSV or XLSX, up to 5 MB.</span>
        </label>

        <button type="submit" className="button" disabled={busyAction !== ""}>
          {busyAction === "preview" ? "Checking spreadsheet..." : "Preview import"}
        </button>
      </form>

      {error ? <p className="form-error form-gap">{error}</p> : null}

      {errorDetails.length > 0 ? (
        <ul className="issue-list">
          {errorDetails.map((item) => (
            <li key={item.rowNumber}>
              <strong>Submitted record {item.rowNumber}</strong>
              <span>{(item.errors || []).join(" ")}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {preview && summary ? (
        <div className="stack form-gap">
          <p className="form-success">{previewMessage}</p>

          <div>
            <h3>Overall summary</h3>
            <div className="stat-grid">
              <div className="stat-card">
                <strong>{summary.totalRows}</strong>
                <span>Total students</span>
              </div>
              <div className="stat-card">
                <strong>{summary.validRows}</strong>
                <span>Valid students</span>
              </div>
              <div className="stat-card">
                <strong>{summary.invalidRows}</strong>
                <span>Invalid students</span>
              </div>
              <div className="stat-card">
                <strong>{summary.totalWarnings}</strong>
                <span>
                  {`Warnings across ${summary.warningRows} student${
                    summary.warningRows === 1 ? "" : "s"
                  }`}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h3>Sections</h3>
            <p className="form-note">
              Students are grouped by the section in this spreadsheet. Proctor
              allocation is a later step, so each section lists its students
              under Not yet allocated.
            </p>
            {groups.length === 0 ? (
              <p className="field-hint">No section groups were returned.</p>
            ) : (
              <div className="stack">
                {groups.map((group) => (
                  <details key={group.section} className="group-card" open>
                    <summary>
                      {`Section ${group.section}`}
                      <span className="field-hint">
                        {`${group.records.length} student${
                          group.records.length === 1 ? "" : "s"
                        }`}
                      </span>
                    </summary>
                    <details className="group-card nested-group" open>
                      <summary>
                        Not yet allocated
                        <span className="field-hint">
                          {`${group.records.length} student${
                            group.records.length === 1 ? "" : "s"
                          }`}
                        </span>
                      </summary>
                      <StudentTable records={group.records} />
                    </details>
                  </details>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3>Validation details</h3>
            <div className="stack">
              <div>
                <h3>Invalid records</h3>
                {invalidRecords.length === 0 ? (
                  <p className="field-hint">No blocking errors.</p>
                ) : (
                  <ul className="issue-list">
                    {invalidRecords.map((record) => (
                      <li key={record.recordId}>
                        <strong>
                          Row {record.rowNumber}
                          {record.student?.usn
                            ? ` · ${record.student.usn}`
                            : ""}
                          {record.fileName ? ` · ${record.fileName}` : ""}
                        </strong>
                        <span>{(record.errors || []).join(" ")}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3>Warning records</h3>
                {warnings.length === 0 ? (
                  <p className="field-hint">No warnings.</p>
                ) : (
                  <ul className="issue-list">
                    {warnings.map((record) => (
                      <li key={`warning-${record.recordId}`}>
                        <strong>
                          Row {record.rowNumber}
                          {record.student?.usn
                            ? ` · ${record.student.usn}`
                            : ""}
                        </strong>
                        <span>{(record.warnings || []).join(" ")}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {result ? (
            <div className="stack">
              <p className="form-success">{result.message}</p>
              {result.data ? (
                <dl className="detail-list">
                  <div>
                    <dt>Academic year</dt>
                    <dd>{displayValue(result.data.academicYear)}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{displayValue(result.data.status)}</dd>
                  </div>
                  <div>
                    <dt>Students imported</dt>
                    <dd>{displayValue(result.data.totalStudents)}</dd>
                  </div>
                </dl>
              ) : null}
              {(result.data?.warnings || []).length > 0 ? (
                <div>
                  <h3>Warnings kept with the import</h3>
                  <ul className="issue-list">
                    {result.data.warnings.map((item) => {
                      const source = preview.validRecords?.[item.rowNumber - 1];
                      return (
                        <li key={item.rowNumber}>
                          <strong>
                            {source
                              ? `Spreadsheet row ${source.rowNumber}`
                              : `Submitted record ${item.rowNumber}`}
                          </strong>
                          <span>{(item.warnings || []).join(" ")}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="stack">
              {summary.invalidRows > 0 ? (
                <p className="form-warning">
                  Finalization stays unavailable until every blocking error is
                  corrected. Warnings do not block the import.
                </p>
              ) : null}
              {summary.validRows === 0 ? (
                <p className="form-warning">
                  At least one valid student is required.
                </p>
              ) : null}
              <button
                type="button"
                className="button"
                onClick={handleFinalize}
                disabled={!canFinalize}
              >
                {busyAction === "finalize"
                  ? "Finalizing import..."
                  : "Finalize import"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default StudentImportPanel;
