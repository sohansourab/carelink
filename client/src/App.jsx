import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { getMe, logout, TOKEN_KEY, USER_KEY } from "./api/client";
import DoctorSummary from "./components/DoctorSummary";
import AuthPage from "./pages/AuthPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HelperDashboard from "./pages/HelperDashboard";
import InviteAcceptPage from "./pages/InviteAcceptPage";
import LandingPage from "./pages/LandingPage";
import OwnerDashboard from "./pages/OwnerDashboard";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(true);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    localStorage.removeItem(TOKEN_KEY);
    let active = true;

    getMe()
      .then(({ user: currentUser, emailVerified: verified }) => {
        if (!active) return;
        setUser(currentUser);
        setEmailVerified(verified !== false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          setUser(null);
        } else {
          setSessionError(`Could not restore your session: ${err.message}`);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleAuth(currentUser, meta = {}) {
    setSessionError("");
    setUser(currentUser);
    setEmailVerified(meta.emailVerified !== false);
  }

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // Clear the local session even if the logout request fails.
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      setSessionError("");
      setUser(null);
      setEmailVerified(true);
    }
  }

  if (loading) {
    return <div className="app-loading">Loading CareLink...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/" replace />
            ) : (
              <AuthPage onAuth={handleAuth} initialError={sessionError} />
            )
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/verify-email"
          element={<VerifyEmailPage user={user} />}
        />
        <Route
          path="/invite/:token"
          element={<InviteAcceptPage user={user} />}
        />
        <Route
          path="/parents/:parentId/summary"
          element={user ? <DoctorSummary /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/"
          element={
            user ? (
              user.role === "owner" ? (
                <OwnerDashboard
                  user={user}
                  onLogout={handleLogout}
                  emailVerified={emailVerified}
                />
              ) : (
                <HelperDashboard
                  user={user}
                  onLogout={handleLogout}
                  emailVerified={emailVerified}
                />
              )
            ) : (
              <LandingPage />
            )
          }
        />
        <Route
          path="*"
          element={<Navigate to={user ? "/" : "/login"} replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}
