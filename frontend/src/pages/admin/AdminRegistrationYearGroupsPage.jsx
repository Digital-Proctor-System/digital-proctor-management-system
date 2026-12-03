import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getErrorMessage } from "../../api/client";
import { getSavedAllocations } from "../../api/proctorAllocationApi";
import "./AdminRegistrationYearGroupsPage.css";

function AdminRegistrationYearGroupsPage() {
  const { academicYear } = useParams();

  const [pageState, setPageState] = useState({
    status: "loading",
    groups: [],
    totalGroups: 0,
    totalStudents: 0,
    message: "",
  });

  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadGroups() {
      setPageState({
        status: "loading",
        groups: [],
        totalGroups: 0,
        totalStudents: 0,
        message: "",
      });

      try {
        const response = await getSavedAllocations(academicYear);
        const data = response.data;

        if (!Array.isArray(data?.groups)) {
          throw new Error("Unexpected group allocation response.");
        }

        if (!ignore) {
          setPageState({
            status: "ready",
            groups: data.groups,
            totalGroups: Number(data.totalGroups || 0),
            totalStudents: Number(data.totalStudents || 0),
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setPageState({
            status: "error",
            groups: [],
            totalGroups: 0,
            totalStudents: 0,
            message: getErrorMessage(
              error,
              "Unable to load allocated Proctor groups."
            ),
          });
        }
      }
    }

    loadGroups();

    return () => {
      ignore = true;
    };
  }, [academicYear, reload]);

  function handleRetry() {
    setReload((count) => count + 1);
  }

  return (
    <div className="admin-registration-groups-page">
      <div className="admin-registration-groups-top">
        <div>
          <h1>Registration Year: {academicYear}</h1>
          <p>
            View the Proctor groups and student allocations for this
            registration year.
          </p>
        </div>

        <Link to="/admin" className="admin-group-back-link">
          ← Back to Dashboard
        </Link>
      </div>

      {pageState.status === "loading" ? (
        <section className="panel" role="status">
          Loading allocated groups...
        </section>
      ) : null}

      {pageState.status === "error" ? (
        <section className="panel">
          <p className="form-error">{pageState.message}</p>

          <button
            type="button"
            className="button"
            onClick={handleRetry}
          >
            Try Again
          </button>
        </section>
      ) : null}

      {pageState.status === "ready" ? (
        <>
          <section className="panel admin-registration-groups-summary">
            <div>
              <h2>Allocation Overview</h2>
              <p>
                Summary of the groups created for {academicYear}.
              </p>
            </div>

            <dl>
              <div>
                <dt>Total Groups</dt>
                <dd>{pageState.totalGroups}</dd>
              </div>

              <div>
                <dt>Total Students</dt>
                <dd>{pageState.totalStudents}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-registration-groups-section">
            <div className="admin-groups-heading">
              <div>
                <h2>Allocated Groups</h2>
                <p>Select a group to view its students.</p>
              </div>

              <button
                type="button"
                className="admin-groups-refresh"
                onClick={handleRetry}
              >
                Refresh
              </button>
            </div>

            {pageState.groups.length === 0 ? (
              <div className="panel admin-registration-groups-empty">
                <p>
                  No Proctor groups have been allocated for this
                  registration year yet.
                </p>
                <Link to="/admin/registration-years">
                  Manage Registration Years →
                </Link>
              </div>
            ) : (
              <div className="admin-groups-grid">
                {pageState.groups.map((group) => (
                  <Link
                    key={group.group_id}
                    to={`/admin/groups/${group.group_id}`}
                    className="admin-group-card"
                  >
                    <div className="admin-group-card-heading">
                      <h3>{group.group_name}</h3>
                      <span>View Students →</span>
                    </div>

                    <dl>
                      <div>
                        <dt>Section</dt>
                        <dd>{group.section || "Not available"}</dd>
                      </div>

                      <div>
                        <dt>Assigned Proctor</dt>
                        <dd>{group.proctor_name || "Not assigned"}</dd>
                      </div>

                      <div>
                        <dt>Students</dt>
                        <dd>{Number(group.student_count || 0)}</dd>
                      </div>
                    </dl>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default AdminRegistrationYearGroupsPage;