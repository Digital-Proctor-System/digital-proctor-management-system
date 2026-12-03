import { useEffect, useState } from "react";
import { getFinalizedRegistrationYears } from "../../api/proctorAllocationApi";
import ProctorAllocationPanel from "./ProctorAllocationPanel";
import "./AdminRegistrationYearsPage.css";
import StudentImportPanel from "./StudentImportPanel";

function AdminRegistrationYearsPage() {
  const [registrationYears, setRegistrationYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRegistrationYears() {
      try {
        setLoading(true);
        setError("");

        const response = await getFinalizedRegistrationYears();

        setRegistrationYears(
          response.data?.registrationYears || []
        );
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load registration years."
        );
      } finally {
        setLoading(false);
      }
    }

    loadRegistrationYears();
  }, []);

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
              </article>
            ))}
          </div>
        )}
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
