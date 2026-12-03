import { useMemo, useRef, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  finalizeStudentImport,
  previewStudentImport,
  previewSectionStudentImports,
} from "../../api/studentImportApi";
import { getAdminProctors } from "../../api/adminProctorApi";

const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{2}$/;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_SECTIONS = 20;

// Returns a section count from the editable text, or null when invalid.
function parseSectionCount(value) {
  const text = String(value ?? "").trim();

  if (!/^\d+$/.test(text)) {
    return null;
  }

  const count = Number(text);
  return count >= 1 && count <= MAX_SECTIONS ? count : null;
}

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

function sectionKey(value) {
  return String(value ?? "").trim().toLowerCase();
}

// Same ordering intent as the backend (ORDER BY section, usn).
function compareUsn(left, right) {
  const a = left.toUpperCase();
  const b = right.toUpperCase();
  return a < b ? -1 : a > b ? 1 : 0;
}

// Sections that will receive Proctors: built from the valid students that
// are sent to finalization. Keys are case-insensitive, like the backend.
function buildAllocationSections(preview) {
  const bySection = new Map();

  (preview?.validRecords || []).forEach((record) => {
    const name = String(record.student?.section ?? "").trim();
    const key = sectionKey(name);

    if (!key) {
      return;
    }

    if (!bySection.has(key)) {
      bySection.set(key, { section: name, usns: [] });
    }

    bySection.get(key).usns.push(String(record.student?.usn ?? "").trim());
  });

  bySection.forEach((entry) => entry.usns.sort(compareUsn));

  const ordered = [];
  const seen = new Set();

  (preview?.sections || []).forEach((section) => {
    const key = sectionKey(section);

    if (!key || seen.has(key) || !bySection.has(key)) {
      return;
    }

    seen.add(key);
    ordered.push(bySection.get(key));
  });

  [...bySection.entries()]
    .filter(([key]) => !seen.has(key))
    .sort(([, left], [, right]) => left.section.localeCompare(right.section))
    .forEach(([, entry]) => ordered.push(entry));

  return ordered;
}

// Accepts an axios response (or an already-unwrapped body) and finds the
// Proctor array whether it is returned as data, data.data or data.proctors.
function extractProctors(response) {
  const body = response?.data ?? response;
  const list =
    [body?.data?.proctors, body?.data, body?.proctors, body, response].find(
      Array.isArray
    ) || [];
  const seen = new Set();

  return list
    .map((item) => {
      const rawId = item?.proctorId ?? item?.proctor_id ?? item?.id;
      const idText = String(rawId ?? "").trim();

      return {
        proctorId: /^\d+$/.test(idText) ? Number(idText) : rawId,
        fullName: String(
          item?.fullName ?? item?.full_name ?? item?.name ?? ""
        ).trim(),
        email: item?.email ?? "",
      };
    })
    .filter((item) => {
      const id = String(item.proctorId ?? "");

      if (!id || id === "undefined" || seen.has(id)) {
        return false;
      }

      seen.add(id);
      return true;
    });
}

// Mirrors the backend rule: students sorted by USN, divided evenly in the
// order the Proctors were selected, first Proctors take any remainder.
function buildDistribution(section, proctorIds, proctorsById) {
  const total = section.usns.length;
  const baseSize = Math.floor(total / proctorIds.length);
  const remainder = total % proctorIds.length;
  let cursor = 0;

  return proctorIds.map((proctorId, index) => {
    const count = baseSize + (index < remainder ? 1 : 0);
    const slice = section.usns.slice(cursor, cursor + count);
    cursor += count;

    return {
      proctorId,
      proctorName:
        proctorsById.get(String(proctorId))?.fullName || `Proctor ${proctorId}`,
      groupName: `${section.section}-${index + 1}`,
      count,
      firstUsn: slice[0] || null,
      lastUsn: slice[slice.length - 1] || null,
    };
  });
}

function uploadError(file, label) {
  if (!file) {
    return `Select a CSV or XLSX spreadsheet${label}.`;
  }

  const extension = fileExtension(file.name);

  if (extension !== ".csv" && extension !== ".xlsx") {
    return `Only CSV and XLSX files are allowed${label} (${file.name}).`;
  }

  if (file.size > MAX_FILE_BYTES) {
    return `File size exceeds the 5 MB limit${label} (${file.name}).`;
  }

  return "";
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

  // Upload mode: combined spreadsheet or separate section spreadsheets.
  const [uploadMode, setUploadMode] = useState("combined");

  // Combined upload.
  const [file, setFile] = useState(null);

  // Section-wise uploads.
  const [sectionUploads, setSectionUploads] = useState([
    { file: null, section: "" },
    { file: null, section: "" },
  ]);

  // Editable text of the section-count input, so it can be cleared while
  // typing. Entries removed by a smaller count are kept here and restored
  // if the count grows again, so selected files are not lost mid-edit.
  const [sectionCountInput, setSectionCountInput] = useState("2");
  const removedSectionUploads = useRef([]);

  // Active Proctors and section-wise selections.
  const [proctors, setProctors] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [proctorError, setProctorError] = useState("");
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

  const allocationSections = useMemo(
    () => (preview ? buildAllocationSections(preview) : []),
    [preview]
  );
  const proctorsById = useMemo(
    () => new Map(proctors.map((item) => [String(item.proctorId), item])),
    [proctors]
  );

  function selectedFor(sectionName) {
    return (
      allocations.find((item) => item.section === sectionName)?.proctorIds || []
    );
  }

  const sectionsMissingProctor = allocationSections.filter(
    (item) => selectedFor(item.section).length === 0
  );
  const finalDistribution = allocationSections.flatMap((section) => {
    const selected = selectedFor(section.section);

    return selected.length > 0
      ? buildDistribution(section, selected, proctorsById).map((row) => ({
          ...row,
          section: section.section,
        }))
      : [];
  });
  const sectionsAllocated = allocationSections.filter(
    (section) => selectedFor(section.section).length > 0
  ).length;
  const studentsExpected = finalDistribution.reduce(
    (total, row) => total + row.count,
    0
  );
  const allSelectedIds = allocations.flatMap((item) => item.proctorIds);
  const allocationsComplete =
    allocationSections.length > 0 &&
    sectionsMissingProctor.length === 0 &&
    new Set(allSelectedIds.map(String)).size === allSelectedIds.length;

  const year = academicYear.trim();
  const yearIsValid = ACADEMIC_YEAR_PATTERN.test(year);
  const summary = preview?.summary;
  const canFinalize =
    Boolean(preview) &&
    !result &&
    busyAction === "" &&
    yearIsValid &&
    summary?.invalidRows === 0 &&
    summary?.validRows > 0 &&
    allocationsComplete;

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

  async function loadProctors() {
    setProctorError("");
    setBusyAction("proctors");

    try {
      const response = await getAdminProctors();
      setProctors(extractProctors(response));
    } catch (requestError) {
      setProctors([]);
      setProctorError(
        getErrorMessage(
          requestError,
          "Unable to load active Proctors. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handlePreview(event) {
    event.preventDefault();
    setError("");
    setErrorDetails([]);
    setResult(null);
    setPreview(null);
    setPreviewMessage("");
    setAllocations([]);
    setProctorError("");

    let files = [];
    let sections = [];

    if (uploadMode === "combined") {
      const message = uploadError(file, "");

      if (message) {
        setError(message);
        return;
      }
    } else {
      const seenSections = new Set();
      const sectionCount = parseSectionCount(sectionCountInput);

      if (sectionCount === null) {
        setError(
          `Number of sections must be a whole number from 1 to ${MAX_SECTIONS}.`
        );
        return;
      }

      const selectedFileCount = sectionUploads.filter(
        (upload) => upload.file
      ).length;

      if (
        sectionUploads.length !== sectionCount ||
        selectedFileCount !== sectionCount
      ) {
        setError(
          `Select one spreadsheet for each of the ${sectionCount} section${
            sectionCount === 1 ? "" : "s"
          } (${selectedFileCount} selected).`
        );
        return;
      }

      for (let index = 0; index < sectionUploads.length; index += 1) {
        const upload = sectionUploads[index];
        const name = upload.section.trim();
        const label = ` for section ${index + 1}`;

        if (!name) {
          setError(`Enter a section name${label}.`);
          return;
        }

        if (seenSections.has(sectionKey(name))) {
          setError(`Section name "${name}" is used more than once.`);
          return;
        }

        seenSections.add(sectionKey(name));

        const message = uploadError(upload.file, label);

        if (message) {
          setError(message);
          return;
        }

        files.push(upload.file);
        sections.push(name);
      }
    }

    if (!yearIsValid) {
      setError("Invalid academic year format.");
      return;
    }

    setBusyAction("preview");

    try {
      const response =
        uploadMode === "combined"
          ? await previewStudentImport(file)
          : await previewSectionStudentImports(files, sections);
      const nextPreview = response.data?.data || null;

      setPreview(nextPreview);
      setAllocations(
        buildAllocationSections(nextPreview).map((item) => ({
          section: item.section,
          proctorIds: [],
        }))
      );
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
      setBusyAction("");
      return;
    }

    // Proctors are loaded once a preview succeeds, for the allocation step.
    await loadProctors();
  }

  function toggleProctor(sectionName, proctorId) {
    const id = String(proctorId);
    const studentCount =
      allocationSections.find((item) => item.section === sectionName)?.usns
        .length || 0;

    setAllocations((current) => {
      const takenElsewhere = current.some(
        (item) =>
          item.section !== sectionName &&
          item.proctorIds.some((value) => String(value) === id)
      );

      return current.map((item) => {
        if (item.section !== sectionName) {
          return item;
        }

        if (item.proctorIds.some((value) => String(value) === id)) {
          return {
            ...item,
            proctorIds: item.proctorIds.filter((value) => String(value) !== id),
          };
        }

        // A section cannot have more Proctors than students.
        if (takenElsewhere || item.proctorIds.length >= studentCount) {
          return item;
        }

        return { ...item, proctorIds: [...item.proctorIds, proctorId] };
      });
    });
  }

  function clearSection(sectionName) {
    setAllocations((current) =>
      current.map((item) =>
        item.section === sectionName ? { ...item, proctorIds: [] } : item
      )
    );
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
      const payload = allocations.map(({ section, proctorIds }) => ({
        section,
        proctorIds,
      }));
      const response = await finalizeStudentImport(year, students, payload);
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
  const createdGroups =
    result?.data?.allocation?.groups ??
    result?.data?.proctorGroups ??
    result?.data?.groups;

  return (
    <section className="panel">
      <h2>Import students</h2>
      <p>
        Upload one CSV or XLSX spreadsheet for all sections, or one spreadsheet
        per section. Check the preview, choose Proctors for every section, then
        finalize the academic year. USN, date of birth, and section are
        required. Other missing fields are warnings. A blank cell keeps existing
        information for a student already registered under that USN.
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
            disabled={busyAction !== ""}
            onChange={(event) => {
              const nextYear = event.target.value;

              if (nextYear !== academicYear) {
                // An existing preview belongs to the previous year.
                resetOutcome();
                setAllocations([]);
                setProctorError("");
              }

              setAcademicYear(nextYear);
              setError("");
              setErrorDetails([]);
            }}
            required
          />
          <span className="field-hint">Use YYYY-YY, for example 2025-26.</span>
        </label>
        <label>
          Upload method
          <select
            value={uploadMode}
            disabled={busyAction !== ""}
            onChange={(event) => {
              setUploadMode(event.target.value);
              setFile(null);
              setSectionUploads([
                { file: null, section: "" },
                { file: null, section: "" },
              ]);
              setSectionCountInput("2");
              removedSectionUploads.current = [];
              setAllocations([]);
              setProctors([]);
              resetOutcome();
            }}
          >
            <option value="combined">
              Full-list upload (all sections together)
            </option>
            <option value="separate">
              Section-wise upload (separate files)
            </option>
          </select>
          <span className="field-hint">
            Choose how you want to upload student records.
          </span>
        </label>

        {uploadMode === "combined" ? (
  <label>
    Student spreadsheet
    <input
      type="file"
      name="file"
      accept=".csv,.xlsx"
      disabled={busyAction !== ""}
      onChange={(event) => {
        setFile(event.target.files?.[0] || null);
        resetOutcome();
        setAllocations([]);
      }}
      required
    />
    <span className="field-hint">
      One CSV or XLSX containing all sections, up to 5 MB.
    </span>
  </label>
) : (
  <div className="stack">
    <label>
      Number of sections
      <input
        type="text"
        inputMode="numeric"
        value={sectionCountInput}
        disabled={busyAction !== ""}
        onChange={(event) => {
          const text = event.target.value;
          const count = parseSectionCount(text);

          setSectionCountInput(text);

          // Empty or invalid text is allowed while editing; it is checked
          // before the preview and leaves the current entries untouched.
          if (count === null || count === sectionUploads.length) {
            return;
          }

          const removed = removedSectionUploads.current;

          for (let index = count; index < sectionUploads.length; index += 1) {
            removed[index] = sectionUploads[index];
          }

          setSectionUploads(
            Array.from(
              { length: count },
              (_, index) =>
                sectionUploads[index] ||
                removed[index] || { file: null, section: "" }
            )
          );

          for (let index = 0; index < count; index += 1) {
            delete removed[index];
          }

          resetOutcome();
          setAllocations([]);
        }}
      />
    </label>

    {sectionUploads.map((upload, index) => (
      <div className="group-card" key={index}>
        <h3>{`Section ${index + 1} spreadsheet`}</h3>

        <label>
          Section name
          <input
            type="text"
            value={upload.section}
            placeholder="For example, A"
            disabled={busyAction !== ""}
            onChange={(event) => {
              const value = event.target.value;

              setSectionUploads((current) =>
                current.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, section: value }
                    : item
                )
              );

              resetOutcome();
              setAllocations([]);
            }}
            required
          />
        </label>

        <label>
          Student spreadsheet
          <input
            type="file"
            accept=".csv,.xlsx"
            disabled={busyAction !== ""}
            onChange={(event) => {
              const selectedFile = event.target.files?.[0] || null;

              setSectionUploads((current) =>
                current.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, file: selectedFile }
                    : item
                )
              );

              resetOutcome();
              setAllocations([]);
            }}
          />
          <span className="field-hint">
            CSV or XLSX, up to 5 MB.
          </span>
          {upload.file ? (
            <span className="field-hint">
              {`Selected file: ${upload.file.name}`}
            </span>
          ) : null}
        </label>
      </div>
    ))}
  </div>
)}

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
              Students are grouped by section. They stay under Not yet
              allocated until the import is finalized with the Proctor
              selections below.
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
            <h3>Proctor allocation</h3>
            <p className="form-note">
              Select one or more Proctors for every section. A Proctor can be
              used in only one section for this registration year. Students are
              divided evenly in USN order, and the Proctors chosen first
              receive any extra student. A section cannot have more Proctors
              than students.
            </p>

            {proctorError ? (
              <div className="stack">
                <p className="form-error">{proctorError}</p>
                <button
                  type="button"
                  className="button"
                  onClick={loadProctors}
                  disabled={busyAction !== ""}
                >
                  {busyAction === "proctors"
                    ? "Loading Proctors..."
                    : "Retry loading Proctors"}
                </button>
              </div>
            ) : null}

            {!proctorError && busyAction === "proctors" ? (
              <p className="field-hint">Loading active Proctors...</p>
            ) : null}

            {!proctorError && busyAction !== "proctors" && proctors.length === 0 ? (
              <p className="form-warning">No active Proctors are available.</p>
            ) : null}

            {proctors.length > 0 && proctors.length < allocationSections.length ? (
              <p className="form-warning">
                {`There are ${allocationSections.length} sections but only ${proctors.length} active Proctor${
                  proctors.length === 1 ? "" : "s"
                }. Every section needs its own Proctor.`}
              </p>
            ) : null}

            {allocationSections.length > 0 && proctors.length > 0 ? (
              <div className="stack">
                {allocationSections.map((section) => {
                  const selected = selectedFor(section.section);
                  const distribution =
                    selected.length > 0
                      ? buildDistribution(section, selected, proctorsById)
                      : [];

                  return (
                    <div className="group-card" key={section.section}>
                      <h3>{`Section ${section.section}`}</h3>
                      <p className="field-hint">
                        {`${section.usns.length} student${
                          section.usns.length === 1 ? "" : "s"
                        } · ${selected.length} of at most ${section.usns.length} Proctor${
                          section.usns.length === 1 ? "" : "s"
                        } selected`}
                      </p>

                      <div className="proctor-grid">
                        {proctors.map((proctor) => {
                          const id = String(proctor.proctorId);
                          const position = selected.findIndex(
                            (value) => String(value) === id
                          );
                          const isSelected = position !== -1;
                          const limitReached =
                            !isSelected && selected.length >= section.usns.length;
                          const owner = allocations.find(
                            (item) =>
                              item.section !== section.section &&
                              item.proctorIds.some(
                                (value) => String(value) === id
                              )
                          );

                          return (
                            <button
                              type="button"
                              key={id}
                              className={`proctor-card${
                                isSelected ? " proctor-card-selected" : ""
                              }`}
                              aria-pressed={isSelected}
                              disabled={
                                Boolean(owner) ||
                                limitReached ||
                                Boolean(result) ||
                                busyAction !== ""
                              }
                              onClick={() =>
                                toggleProctor(section.section, proctor.proctorId)
                              }
                            >
                              <strong>
                                {proctor.fullName || `Proctor ${id}`}
                              </strong>
                              {proctor.email ? (
                                <span className="field-hint">
                                  {proctor.email}
                                </span>
                              ) : null}
                              <span className="field-hint">
                                {isSelected
                                  ? `Selected (#${position + 1})`
                                  : owner
                                  ? `Assigned to Section ${owner.section}`
                                  : limitReached
                                  ? "Maximum Proctors reached"
                                  : "Available"}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {selected.length > 0 && !result ? (
                        <button
                          type="button"
                          className="button"
                          onClick={() => clearSection(section.section)}
                          disabled={busyAction !== ""}
                        >
                          Clear selection
                        </button>
                      ) : null}

                      {selected.length === 0 ? (
                        <p className="form-warning">
                          Select at least one Proctor for this section.
                        </p>
                      ) : (
                        <>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Section</th>
                                  <th>Group</th>
                                  <th>Proctor</th>
                                  <th>Expected students</th>
                                  <th>USN range</th>
                                </tr>
                              </thead>
                              <tbody>
                                {distribution.map((row) => (
                                  <tr key={row.proctorId}>
                                    <td>{section.section}</td>
                                    <td>{row.groupName}</td>
                                    <td>{row.proctorName}</td>
                                    <td>{row.count}</td>
                                    <td>
                                      {row.firstUsn
                                        ? row.firstUsn === row.lastUsn
                                          ? row.firstUsn
                                          : `${row.firstUsn} – ${row.lastUsn}`
                                        : "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}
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
                  <div>
                    <dt>Proctor groups created</dt>
                    <dd>{displayValue(result.data.allocation?.totalGroups)}</dd>
                  </div>
                  <div>
                    <dt>Students allocated</dt>
                    <dd>{displayValue(result.data.allocation?.totalStudents)}</dd>
                  </div>
                </dl>
              ) : null}
              {Array.isArray(createdGroups) ? (
                <div>
                  <h3>Proctor groups created</h3>
                  <ul className="issue-list">
                    {createdGroups.map((group) => (
                      <li key={group.groupId ?? group.groupName}>
                        <strong>{group.groupName}</strong>
                        <span>
                          {`Section ${displayValue(group.section)} · ${
                            proctorsById.get(String(group.proctorId))
                              ?.fullName || `Proctor ${group.proctorId}`
                          } · ${group.studentCount} student${
                            group.studentCount === 1 ? "" : "s"
                          }`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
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
              <div>
                <h3>Final allocation preview</h3>
                <div className="stat-grid">
                  <div className="stat-card">
                    <strong>{sectionsAllocated}</strong>
                    <span>Sections allocated</span>
                  </div>
                  <div className="stat-card">
                    <strong>{finalDistribution.length}</strong>
                    <span>Proctor groups expected</span>
                  </div>
                  <div className="stat-card">
                    <strong>{studentsExpected}</strong>
                    <span>Students expected to be allocated</span>
                  </div>
                </div>
                {finalDistribution.length === 0 ? (
                  <p className="field-hint">
                    Select Proctors above to see the final allocation.
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Section</th>
                          <th>Group name</th>
                          <th>Proctor name</th>
                          <th>Expected student count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {finalDistribution.map((row) => (
                          <tr key={`${row.section}-${row.groupName}`}>
                            <td>{row.section}</td>
                            <td>{row.groupName}</td>
                            <td>{row.proctorName}</td>
                            <td>{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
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
              {summary.validRows > 0 && !allocationsComplete ? (
                <p className="form-warning">
                  {sectionsMissingProctor.length > 0
                    ? `Select at least one Proctor for: ${sectionsMissingProctor
                        .map((item) => item.section)
                        .join(", ")}.`
                    : "Review the Proctor selections before finalizing."}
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