import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getMyOfficialDetails,
  getMyPersonalDetails,
  saveMyPersonalDetails,
  getMyAcademicDetails,
} from "../../api/studentProfileApi";
import "./StudentProfilePage.css";

const PERSONAL_GROUPS = [
  {
    title: "Family Details",
    fields: [
      { name: "fatherName", label: "Father's name" },
      { name: "motherName", label: "Mother's name" },
      { name: "guardianName", label: "Guardian's name" },
      { name: "fatherOccupation", label: "Father's occupation" },
      { name: "motherOccupation", label: "Mother's occupation" },
      { name: "guardianOccupation", label: "Guardian's occupation" },
    ],
  },
  {
    title: "Admission Details",
    fields: [
      { name: "admissionQuota", label: "Admission quota" },
      { name: "admissionRank", label: "Admission rank" },
      { name: "admissionType", label: "Admission type" },
      { name: "admissionNumber", label: "Admission number" },
    ],
  },
  {
    title: "Address Details",
    fields: [
      { name: "permanentAddress", label: "Permanent address", multiline: true },
      { name: "currentAddress", label: "Current address", multiline: true },
      { name: "hostelDetails", label: "Hostel details" },
      {
        name: "parentsOfficialAddress",
        label: "Parents' official address",
        multiline: true,
      },
      {
        name: "guardianOfficialAddress",
        label: "Guardian's official address",
        multiline: true,
      },
    ],
  },
  {
    title: "Health and Emergency Contact",
    fields: [
      { name: "bloodGroup", label: "Blood group" },
      {
        name: "allergiesDiseases",
        label: "Allergies or diseases",
        multiline: true,
      },
      { name: "medicines", label: "Medicines", multiline: true },
      { name: "emergencyContactName", label: "Emergency contact name" },
      {
        name: "emergencyContactRelationship",
        label: "Relationship",
      },
      {
        name: "emergencyContactMobile",
        label: "Emergency contact mobile",
      },
    ],
  },
  {
    title: "Academic Interests and Goals",
    fields: [
      { name: "subjectsOfInterest", label: "Subjects of interest", multiline: true },
      { name: "subjectsKnown", label: "Subjects known", multiline: true },
      {
        name: "difficultSubjects",
        label: "Difficult subjects",
        multiline: true,
      },
      {
        name: "technologiesKnown",
        label: "Technologies known",
        multiline: true,
      },
      { name: "ambitions", label: "Ambitions", multiline: true },
      { name: "goals", label: "Goals", multiline: true },
      { name: "goalPlans", label: "Plans to achieve goals", multiline: true },
      { name: "strengths", label: "Strengths", multiline: true },
      { name: "weaknesses", label: "Weaknesses", multiline: true },
      {
        name: "languages",
        label: "Languages (separate multiple languages with commas)",
        type: "languages",
      },
      { name: "roleModel", label: "Role model", multiline: true },
      { name: "otherInterests", label: "Other interests", multiline: true },
      { name: "hobbies", label: "Hobbies", multiline: true },
    ],
  },
  {
    title: "Additional Information",
    fields: [
      { name: "aboutCandidate", label: "About yourself", multiline: true },
      {
        name: "additionalInformation",
        label: "Additional information",
        multiline: true,
      },
    ],
  },
];

function createEmptyPersonalDetails(details = {}) {
  const result = {};

  for (const group of PERSONAL_GROUPS) {
    for (const field of group.fields) {
      const value = details[field.name];

      if (field.type === "languages") {
        if (Array.isArray(value)) {
          result[field.name] = value.join(", ");
        } else if (typeof value === "string") {
          try {
            const parsed = JSON.parse(value);
            result[field.name] = Array.isArray(parsed)
              ? parsed.join(", ")
              : value;
          } catch {
            result[field.name] = value;
          }
        } else {
          result[field.name] = "";
        }
      } else {
        result[field.name] =
          value === null || value === undefined ? "" : String(value);
      }
    }
  }

  return result;
}

function displayValue(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "Not provided";
  }

  return String(value);
}

function formatDate(value) {
  if (!value) {
    return "Not available";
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

function formatMark(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "Not uploaded";
  }

  return String(value);
}

function OfficialDetailsPanel({ details }) {
  const fields = [
    { label: "USN", value: details.usn },
    { label: "Full name", value: details.fullName },
    { label: "Date of birth", value: formatDate(details.dateOfBirth) },
    { label: "Gender", value: details.gender },
    { label: "Student mobile", value: details.studentMobile },
    { label: "Student email", value: details.studentEmail },
    { label: "Parent mobile", value: details.parentMobile },
    { label: "Parent email", value: details.parentEmail },
    { label: "Registration year", value: details.academicYear },
    { label: "Section", value: details.section },
    { label: "Current semester", value: details.currentSemester },
  ];

  return (
    <section className="panel student-profile-section">
      <div className="student-profile-section-heading">
        <div>
          <h2>Official Student Details</h2>
          <p>Information maintained using the college registration records.</p>
        </div>
        <span className="badge badge-valid">Read only</span>
      </div>

      <dl className="student-profile-details-grid">
        {fields.map((field) => (
          <div key={field.label}>
            <dt>{field.label}</dt>
            <dd>{displayValue(field.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AcademicDetailsPanel({ records }) {
  if (records.length === 0) {
    return (
      <section className="panel student-profile-section">
        <h2>Academic Details</h2>
        <p>No academic semester records are available yet.</p>
      </section>
    );
  }

  return (
    <section className="panel student-profile-section">
      <h2>Academic Details</h2>
      <p>Semester-wise academic records and assessment information.</p>

      <div className="student-profile-academic-list">
        {records.map((record) => {
          const subjects = Array.isArray(record.subjects)
            ? record.subjects
            : [];

          return (
            <article
              className="student-profile-academic-card"
              key={record.semesterRecordId}
            >
              <div className="student-profile-academic-heading">
                <div>
                  <h3>Semester {record.semesterNumber}</h3>
                  <p className="field-hint">
                    Registration year: {displayValue(record.academicYear)}
                  </p>
                </div>

                <div className="student-profile-attempt">
                  <span
                    className={
                      record.attemptType === "regular"
                        ? "badge badge-valid"
                        : "badge badge-warning"
                    }
                  >
                    {displayValue(record.attemptType)}
                  </span>
                  <span>Attempt {record.attemptNumber}</span>
                </div>
              </div>

              <dl className="student-profile-details-grid student-profile-academic-meta">
                <div>
                  <dt>Commencement date</dt>
                  <dd>{formatDate(record.commencementDate)}</dd>
                </div>
                <div>
                  <dt>Completion date</dt>
                  <dd>{formatDate(record.completionDate)}</dd>
                </div>
                <div>
                  <dt>CGPA</dt>
                  <dd>{displayValue(record.cgpa)}</dd>
                </div>
                <div>
                  <dt>Semester remarks</dt>
                  <dd>{displayValue(record.remarks)}</dd>
                </div>
              </dl>

              {subjects.length === 0 ? (
                <p className="student-profile-empty-note">
                  No subjects have been recorded for this semester attempt.
                </p>
              ) : (
                <div className="table-wrap">
                  <table
                    className="data-table"
                    aria-label={`Semester ${record.semesterNumber} academic details`}
                  >
                    <thead>
                      <tr>
                        <th scope="col">Subject code</th>
                        <th scope="col">Subject</th>
                        <th scope="col">IA1</th>
                        <th scope="col">IA2</th>
                        <th scope="col">IA3</th>
                        <th scope="col">SEE</th>
                        <th scope="col">Attendance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjects.map((subject) => (
                        <tr key={subject.semesterSubjectId}>
                          <td>{subject.subjectCode}</td>
                          <td>{subject.subjectName}</td>
                          <td>{formatMark(subject.assessments?.ia1Marks)}</td>
                          <td>{formatMark(subject.assessments?.ia2Marks)}</td>
                          <td>{formatMark(subject.assessments?.ia3Marks)}</td>
                          <td>{formatMark(subject.assessments?.seeMarks)}</td>
                          <td>
                            {subject.attendance?.attendancePercentage !== null &&
                            subject.attendance?.attendancePercentage !== undefined
                              ? `${subject.attendance.attendancePercentage}%`
                              : "Not uploaded"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function PersonalDetailsForm({
  details,
  onChange,
  onSave,
  saving,
  saveMessage,
  saveError,
}) {
  return (
    <section className="panel student-profile-section">
      <div className="student-profile-section-heading">
        <div>
          <h2>Personal Details</h2>
          <p>
            Complete and maintain your personal, family, health and emergency
            contact information.
          </p>
        </div>
        <span className="badge badge-warning">Editable</span>
      </div>

      <form className="student-profile-form" onSubmit={onSave}>
        {PERSONAL_GROUPS.map((group) => (
          <fieldset
            className="student-profile-fieldset"
            key={group.title}
            disabled={saving}
          >
            <legend>{group.title}</legend>

            <div className="student-profile-form-grid">
              {group.fields.map((field) => (
                <label
                  key={field.name}
                  className={
                    field.multiline
                      ? "student-profile-field student-profile-field-wide"
                      : "student-profile-field"
                  }
                >
                  {field.label}

                  {field.multiline ? (
                    <textarea
                      rows={3}
                      value={details[field.name] || ""}
                      onChange={(event) =>
                        onChange(field.name, event.target.value)
                      }
                    />
                  ) : (
                    <input
                      type="text"
                      value={details[field.name] || ""}
                      onChange={(event) =>
                        onChange(field.name, event.target.value)
                      }
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        {saveError ? (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        ) : null}

        {saveMessage ? (
          <p className="form-success" role="status">
            {saveMessage}
          </p>
        ) : null}

        <div className="row-actions">
          <button type="submit" className="button" disabled={saving}>
            {saving ? "Saving..." : "Save Personal Details"}
          </button>
        </div>
      </form>
    </section>
  );
}

function StudentProfilePage() {
  const [profileState, setProfileState] = useState({
    status: "loading",
    officialDetails: null,
    personalDetails: {},
    academicRecords: [],
    message: "",
  });

  const [personalDetails, setPersonalDetails] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadProfile() {
      setProfileState({
        status: "loading",
        officialDetails: null,
        personalDetails: {},
        academicRecords: [],
        message: "",
      });

      try {
        const [
          officialResponse,
          personalResponse,
          academicResponse,
        ] = await Promise.all([
          getMyOfficialDetails(),
          getMyPersonalDetails(),
          getMyAcademicDetails(),
        ]);

        const officialDetails = officialResponse.data?.data;
        const personalData = personalResponse.data?.data;
        const academicRecords = academicResponse.data?.data;

        if (
          !officialDetails ||
          !Array.isArray(academicRecords)
        ) {
          throw new Error("Unexpected Student profile response.");
        }

        const formattedPersonalDetails =
          createEmptyPersonalDetails(personalData || {});

        if (!ignore) {
          setPersonalDetails(formattedPersonalDetails);

          setProfileState({
            status: "ready",
            officialDetails,
            personalDetails: formattedPersonalDetails,
            academicRecords,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setProfileState({
            status: "error",
            officialDetails: null,
            personalDetails: {},
            academicRecords: [],
            message: getErrorMessage(
              error,
              "Unable to load your Student profile."
            ),
          });
        }
      }
    }

    loadProfile();

    return () => {
      ignore = true;
    };
  }, [reload]);

  function handlePersonalChange(field, value) {
    setPersonalDetails((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaveMessage("");
    setSaveError("");
  }

  async function handleSavePersonalDetails(event) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setSaveMessage("");
    setSaveError("");

    const payload = {
      ...personalDetails,
      languages: personalDetails.languages
        ? personalDetails.languages
            .split(",")
            .map((language) => language.trim())
            .filter(Boolean)
        : null,
    };

    try {
      await saveMyPersonalDetails(payload);

      setSaveMessage("Your personal details were saved successfully.");

      // Reload from the backend to confirm the saved values.
      setReload((count) => count + 1);
    } catch (error) {
      setSaveError(
        getErrorMessage(
          error,
          "Unable to save your personal details."
        )
      );
    } finally {
      setSaving(false);
    }
  }

  function handleRetry() {
    setReload((count) => count + 1);
  }

  return (
    <div className="stack student-profile-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>My Profile</h2>
            <p>
              View your official college information, academic history and
              personal details.
            </p>
          </div>

          <button
            type="button"
            className="button button-quiet"
            onClick={handleRetry}
            disabled={profileState.status === "loading" || saving}
          >
            Refresh
          </button>
        </div>

        {profileState.status === "loading" ? (
          <p className="muted" role="status">
            Loading your profile...
          </p>
        ) : null}

        {profileState.status === "error" ? (
          <div className="student-profile-state">
            <p className="form-error">{profileState.message}</p>
            <button type="button" className="button" onClick={handleRetry}>
              Try again
            </button>
          </div>
        ) : null}
      </section>

      {profileState.status === "ready" ? (
        <>
          <OfficialDetailsPanel details={profileState.officialDetails} />

          <AcademicDetailsPanel records={profileState.academicRecords} />

          <PersonalDetailsForm
            details={personalDetails}
            onChange={handlePersonalChange}
            onSave={handleSavePersonalDetails}
            saving={saving}
            saveMessage={saveMessage}
            saveError={saveError}
          />
        </>
      ) : null}
    </div>
  );
}

export default StudentProfilePage;
