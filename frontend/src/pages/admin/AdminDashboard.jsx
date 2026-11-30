import InviteProctorPanel from "./InviteProctorPanel";

function AdminDashboard() {
  return (
    <div className="stack">
      <InviteProctorPanel />
      <section className="panel">
        <h2>Administrator workspace</h2>
        <p>
          Student import, proctor allocation, announcements, and attendance
          upload will be added in later steps.
        </p>
      </section>
    </div>
  );
}

export default AdminDashboard;
