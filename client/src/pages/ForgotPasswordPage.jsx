import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Email is required.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await forgotPassword(email.trim());
      setMessage(
        data?.message ||
          "If an account with that email exists, a password reset link has been sent."
      );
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
          <p className="muted">Reset your password</p>
        </div>

        <p className="muted small">
          Enter your account email and we will send you a reset link valid for
          one hour.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field" htmlFor="forgot-email">
            Email
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={submitting}
              required
            />
          </label>

          {message && (
            <p className="success" role="status">
              {message}
            </p>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <p className="auth-footer muted small">
          <Link to="/login">Back to login</Link>
        </p>
      </div>
    </div>
  );
}
