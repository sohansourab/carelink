import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { login, register, TOKEN_KEY } from "../api/client";
import PasswordInput from "../components/PasswordInput";

export default function AuthPage({ onAuth, initialError = "" }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get("redirect");
  const redirectTo =
    redirectParam && redirectParam.startsWith("/") && !redirectParam.startsWith("//")
      ? redirectParam
      : "/";

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(
    searchParams.get("role") === "helper" ? "helper" : "owner"
  );
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (mode === "register" && !name.trim()) {
      setError("Name is required.");
      return;
    }

    if (mode === "register" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      const data =
        mode === "register"
          ? await register({ name: name.trim(), email: email.trim(), password, role })
          : await login({ email: email.trim(), password });

      localStorage.removeItem(TOKEN_KEY);
      onAuth(data.user, { emailVerified: data.emailVerified });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-brand">
          <h1>CareLink</h1>
          <p className="muted">Simple care coordination for families and helpers.</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button
            type="button"
            className={mode === "login" ? "auth-tab active" : "auth-tab"}
            onClick={() => switchMode("login")}
            aria-pressed={mode === "login"}
          >
            Login
          </button>
          <button
            type="button"
            className={mode === "register" ? "auth-tab active" : "auth-tab"}
            onClick={() => switchMode("register")}
            aria-pressed={mode === "register"}
          >
            Register
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <label className="field" htmlFor="auth-name">
              Name
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={submitting}
                required
              />
            </label>
          )}

          <label className="field" htmlFor="auth-email">
            Email
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <PasswordInput
              id="auth-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={mode === "register" ? 6 : undefined}
              disabled={submitting}
              required
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
            />
          </div>

          {mode === "login" && (
            <div className="auth-links">
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
          )}

          {mode === "register" && (
            <label className="field" htmlFor="auth-role">
              Role
              <select
                id="auth-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                disabled={submitting}
              >
                <option value="owner">Owner</option>
                <option value="helper">Helper</option>
              </select>
            </label>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting
              ? mode === "register"
                ? "Creating account..."
                : "Logging in..."
              : mode === "register"
                ? "Create account"
                : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
