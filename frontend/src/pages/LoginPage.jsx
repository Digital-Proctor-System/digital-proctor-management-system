import { useState } from "react";
import { Navigate } from "react-router-dom";
import { homePathForRole, useAuth } from "../context/AuthContext";

function LoginPage() {
  const { user, loading, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="screen-center">
        <p className="muted">Checking your session...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const result = await login(username, password);

    if (!result.ok) {
      setError(result.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-card">
        <p className="eyebrow">Digital Proctor Management System</p>
        <h1>Sign in</h1>
        <p className="lede">
          Use the username and password for your admin, proctor, or student
          account.
        </p>

        <form onSubmit={handleSubmit} className="form">
          {error ? <p className="form-error">{error}</p> : null}

          <label>
            Username
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          <button type="submit" className="button" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </section>
    </div>
  );
}

export default LoginPage;
