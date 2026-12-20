import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { getMe, TOKEN_KEY, USER_KEY } from "./api/client";
import DoctorSummary from "./components/DoctorSummary";
import AuthPage from "./pages/AuthPage";
import HelperDashboard from "./pages/HelperDashboard";
import InviteAcceptPage from "./pages/InviteAcceptPage";
import LandingPage from "./pages/LandingPage";
import OwnerDashboard from "./pages/OwnerDashboard";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY))
  );
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;

    let active = true;
    getMe()
      .then(({ user: currentUser }) => {
        if (!active) return;
        setUser(currentUser);
        localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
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

  function handleAuth(currentUser) {
    setSessionError("");
    setUser(currentUser);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setSessionError("");
    setUser(null);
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
                <OwnerDashboard user={user} onLogout={handleLogout} />
              ) : (
                <HelperDashboard user={user} onLogout={handleLogout} />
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
