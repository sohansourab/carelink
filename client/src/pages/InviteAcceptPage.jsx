import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { acceptInvite, previewInvite } from "../api/client";

function formatExpiry(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function InviteAcceptPage({ user }) {
  const { token } = useParams();
  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [acceptedParent, setAcceptedParent] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    previewInvite(token)
      .then((data) => {
        if (active) setInvite(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  async function handleAccept() {
    setError("");
    setAccepting(true);
    try {
      const result = await acceptInvite(token);
      setAcceptedParent(result.parent);
      setInvite((prev) => (prev ? { ...prev, valid: false, status: "used" } : prev));
    } catch (err) {
      setError(err.message);
    } finally {
      setAccepting(false);
    }
  }

  const redirect = encodeURIComponent(`/invite/${token}`);

  return (
    <div className="invite-page">
      <div className="card invite-card">
        <div className="auth-brand">
          <h1>CareLink</h1>
          <span className="muted small">Helper invite</span>
        </div>

        {loading && <p className="muted">Checking invite...</p>}

        {error && !invite && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {acceptedParent && (
          <>
            <p className="success" role="status">
              You are now linked as a helper for {invite?.parentName || "this parent"}.
            </p>
            <Link to="/" className="btn btn-block">
              Go to dashboard
            </Link>
          </>
        )}

        {invite && !acceptedParent && (
          <>
            <h2>{invite.parentName}</h2>
            <p className="muted small">
              Invite status: {invite.status} · Expires{" "}
              {formatExpiry(invite.expiresAt)}
            </p>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            {invite.status === "valid" && (
              <>
                {!user && (
                  <>
                    <p className="muted small">
                      Sign in or register as a helper to accept this invite.
                    </p>
                    <Link
                      className="btn btn-block"
                      to={`/login?redirect=${redirect}&role=helper`}
                    >
                      Sign in / Register
                    </Link>
                  </>
                )}

                {user && user.role !== "helper" && (
                  <p className="error" role="alert">
                    Only helper accounts can accept this invite.
                  </p>
                )}

                {user && user.role === "helper" && (
                  <button
                    type="button"
                    className="btn btn-block"
                    onClick={handleAccept}
                    disabled={accepting}
                  >
                    {accepting ? "Accepting..." : "Accept invite"}
                  </button>
                )}
              </>
            )}

            {invite.status === "used" && (
              <p className="muted small">This invite has already been used.</p>
            )}

            {invite.status === "expired" && (
              <p className="muted small">
                This invite has expired. Ask the parent owner for a new link.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
