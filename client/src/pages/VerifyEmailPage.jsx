import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../api/client";

export default function VerifyEmailPage({ user }) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const startedRef = useRef(false);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing its token.");
      return;
    }

    verifyEmail(token)
      .then((data) => {
        setStatus("success");
        setMessage(data?.message || "Email verified successfully.");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message);
      });
  }, [token]);

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-brand">
          <h1>CareLink</h1>
          <p className="muted">Email verification</p>
        </div>

        {status === "loading" && <p className="muted">Verifying your email...</p>}

        {status === "success" && (
          <p className="success" role="status">
            {message}
          </p>
        )}

        {status === "error" && (
          <p className="error" role="alert">
            {message}
          </p>
        )}

        <Link to={user ? "/" : "/login"} className="btn btn-block">
          {user ? "Go to dashboard" : "Go to login"}
        </Link>
      </div>
    </div>
  );
}
