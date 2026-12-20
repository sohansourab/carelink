import { useState } from "react";
import { resendVerification } from "../api/client";

export default function DashboardHeader({
  user,
  onLogout,
  emailVerified = true,
}) {
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  async function handleResend() {
    setResending(true);
    setResendMessage("");
    try {
      const data = await resendVerification(user.email);
      setResendMessage(
        data?.message || "Verification email sent. Check your inbox."
      );
    } catch (err) {
      setResendMessage(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <h1>CareLink</h1>
          <span className="muted small">
            {user.role === "owner" ? "Owner dashboard" : "Helper dashboard"}
          </span>
        </div>

        <div className="header-user">
          <span className="user-name">{user.name}</span>
          <span className={`badge badge-role badge-${user.role}`}>
            {user.role}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </header>

      {emailVerified === false && (
        <div className="verify-notice" role="status">
          <span>
            Your email isn&apos;t verified yet. Check your inbox for the
            verification link.
          </span>
          {resendMessage ? (
            <span className="verify-notice-result">{resendMessage}</span>
          ) : (
            <button
              type="button"
              className="btn btn-small btn-secondary"
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? "Sending..." : "Resend email"}
            </button>
          )}
        </div>
      )}
    </>
  );
}
