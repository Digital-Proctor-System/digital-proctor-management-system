import InviteProctorPanel from "./InviteProctorPanel";
import ProctorAllocationPanel from "./ProctorAllocationPanel";
import StudentImportPanel from "./StudentImportPanel";

function AdminDashboard() {
  return (
    <div className="stack">
      <InviteProctorPanel />
      <StudentImportPanel />
      <ProctorAllocationPanel />
      <section className="panel">
        <h2>Administrator workspace</h2>
        <p>Announcements and attendance upload will be added in later steps.</p>
      </section>
    </div>
  );
}

export default AdminDashboard;
