
import { useEffect, useState } from "react";
import { getAdminProctors } from "../../api/adminProctorApi";
import { getErrorMessage } from "../../api/client";
import InviteProctorPanel from "./InviteProctorPanel";
import "./AdminProctorsPage.css";

function AdminProctorsPage() {
  const [proctors, setProctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProctors() {
      try {
        const response = await getAdminProctors();
        setProctors(response.data?.proctors || []);
      } catch (err) {
        setError(
          getErrorMessage(err, "Unable to load Proctors.")
        );
      } finally {
        setLoading(false);
      }
    }

    loadProctors();
  }, []);

  return (
    <div className="admin-proctors-page">
      <section className="admin-proctors-section">
        <div className="admin-proctors-heading">
          <p>
            View active Proctors and their current registration-year
            allocations.
          </p>
        </div>

        {loading ? (
          <p className="admin-proctors-message">
            Loading Proctors...
          </p>
        ) : error ? (
          <p className="admin-proctors-error">{error}</p>
        ) : proctors.length === 0 ? (
          <p className="admin-proctors-message">
            No active Proctors found.
          </p>
        ) : (
          <div className="admin-proctors-grid">
            {proctors.map((proctor) => (
              <article
                className="admin-proctor-card"
                key={proctor.proctorId}
              >
                <h2>{proctor.fullName || "Name not available"}</h2>

                {proctor.allocations.length > 0 ? (
                  <div className="admin-proctor-allocations">
                    <h3>Current Allocations</h3>

                    {proctor.allocations.map((allocation, index) => (
                      <div
                        className="admin-proctor-allocation"
                        key={`${allocation.academicYear}-${allocation.groupName}-${index}`}
                      >
                        <div>
                          <span>Registration Year</span>
                          <strong>{allocation.academicYear}</strong>
                        </div>

                        <div>
                          <span>Section</span>
                          <strong>{allocation.section}</strong>
                        </div>

                        <div>
                          <span>Group</span>
                          <strong>{allocation.groupName}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-proctor-unallocated">
                    Not allocated to any registration year yet.
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="admin-proctor-invitation-section">
        <InviteProctorPanel />
      </section>
    </div>
  );
}

export default AdminProctorsPage;
