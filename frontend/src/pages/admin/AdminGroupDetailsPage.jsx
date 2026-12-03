import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getErrorMessage } from "../../api/client";
import { getAdminGroupDetails } from "../../api/proctorAllocationApi";
import "./AdminGroupDetailsPage.css";

function AdminGroupDetailsPage() {
  const { groupId } = useParams();

  const [pageState, setPageState] = useState({
    status: "loading",
    group: null,
    students: [],
    message: "",
  });

  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function load() {
      setPageState({
        status: "loading",
        group: null,
        students: [],
        message: "",
      });

      try {
        const response = await getAdminGroupDetails(groupId);
        const data = response.data;

        if (!data?.group || !Array.isArray(data.students)) {
          throw new Error("Unexpected group details response.");
        }

        if (!ignore) {
          setPageState({
            status: "ready",
            group: data.group,
            students: data.students,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setPageState({
            status: "error",
            group: null,
            students: [],
            message: getErrorMessage(
              error,
              "Unable to load Proctor group details."
            ),
          });
        }
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, [groupId, reload]);

  const group = pageState.group;

  return (
    <div className="admin-group-details-page">
      <div className="admin-group-details-top">
        <div>
          <h1>Group Details</h1>
          <p>
            View registration information, current Proctor assignment
            and students belonging to this group.
          </p>
        </div>

        <Link to="/admin" className="admin-group-back-link">
          ← Back to Dashboard
        </Link>
      </div>

      {pageState.status === "loading" ? (
        <section className="panel admin-group-details-state" role="status">
          Loading group details...
        </section>
      ) : null}

      {pageState.status === "error" ? (
        <section className="panel admin-group-details-state">
          <p className="form-error">{pageState.message}</p>

          <div className="row-actions">
            <button
              type="button"
              className="button"
              onClick={() => setReload((count) => count + 1)}
            >
              Try Again
            </button>

            <Link to="/admin" className="admin-group-back-link">
              Back to Dashboard
            </Link>
          </div>
        </section>
      ) : null}

      {pageState.status === "ready" && group ? (
        <>
          <section className="panel admin-group-summary">
            <div className="admin-group-summary-heading">
              <div>
                <h2>{group.groupName}</h2>
                <p>Group overview</p>
              </div>

              <span className="admin-group-student-count">
                {group.totalStudents} Students
              </span>
            </div>

            <dl className="admin-group-summary-grid">
              <div>
                <dt>Registration Year</dt>
                <dd>{group.academicYear}</dd>
              </div>

              <div>
                <dt>Section</dt>
                <dd>{group.section || "Not available"}</dd>
              </div>

              <div>
                <dt>Assigned Proctor</dt>
                <dd>{group.proctorName || "Not assigned"}</dd>
              </div>

              <div>
                <dt>Student Count</dt>
                <dd>{group.totalStudents}</dd>
              </div>
            </dl>
          </section>

          <section className="panel admin-group-students">
            <div className="admin-group-students-heading">
              <div>
                <h2>Students</h2>
                <p>
                  Students currently belonging to {group.groupName}.
                </p>
              </div>

              <span className="admin-group-student-count">
                {pageState.students.length} Students
              </span>
            </div>

            {pageState.students.length === 0 ? (
              <div className="admin-group-details-state">
                No active students are currently assigned to this group.
              </div>
            ) : (
              <div className="table-wrap">
                <table
                  className="data-table admin-group-students-table"
                  aria-label={`Students in ${group.groupName}`}
                >
                  <thead>
                    <tr>
                      <th scope="col">Sl. No.</th>
                      <th scope="col">USN</th>
                      <th scope="col">Student Name</th>
                      <th scope="col">Section</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pageState.students.map((student, index) => (
                      <tr key={student.intakeStudentId}>
                        <td>{index + 1}</td>
                        <td>{student.usn}</td>
                        <td>{student.fullName || "Not provided"}</td>
                        <td>{student.section || "Not available"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default AdminGroupDetailsPage;