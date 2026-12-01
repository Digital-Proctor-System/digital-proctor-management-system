function PlaceholderPage({ title }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="form-warning">Under development</p>
      <p>
        The {title} screen is not available yet. It will be added in a later
        step.
      </p>
    </section>
  );
}

export default PlaceholderPage;
