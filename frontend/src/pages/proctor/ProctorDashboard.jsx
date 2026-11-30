import CompleteProfilePanel from "./CompleteProfilePanel";

function ProctorDashboard() {
  return (
    <div className="stack">
      <CompleteProfilePanel />
      <section className="panel">
        <h2>Proctor workspace</h2>
        <p>
          Assigned students, surveys, meetings, and reviews will be added in
          later steps.
        </p>
      </section>
    </div>
  );
}

export default ProctorDashboard;
