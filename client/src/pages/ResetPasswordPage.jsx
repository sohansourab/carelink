import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../api/client";
import PasswordInput from "../components/PasswordInput";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!token) {
      setError("Reset token is missing or invalid.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await resetPassword(token, password);
      setMessage(data?.message || "Password reset successful.");
      setPassword("");
      setConfirmPassword("");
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
          <p className="muted">Choose a new password</p>
        </div>

        {!message ? (
          <form className="auth-form" onSubmit={handleSubmit}>
            {!token && (
              <p className="error" role="alert">
                This reset link is missing its token.
              </p>
            )}

            <div className="field">
              <label htmlFor="reset-password">New password</label>
              <PasswordInput
                id="reset-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                disabled={submitting}
                required
                autoComplete="new-password"
              />
            </div>

            <div className="field">
              <label htmlFor="reset-confirm">Confirm password</label>
              <PasswordInput
                id="reset-confirm"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={6}
                disabled={submitting}
                required
                autoComplete="new-password"
              />
            </div>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-block" disabled={submitting}>
              {submitting ? "Updating..." : "Reset password"}
            </button>
          </form>
        ) : (
          <>
            <p className="success" role="status">
              {message}
            </p>
            <Link to="/login" className="btn btn-block">
              Go to login
            </Link>
          </>
        )}

        {!message && (
          <p className="auth-footer muted small">
            <Link to="/login">Back to login</Link>
          </p>
        )}
      </div>
    </div>
  );
}
