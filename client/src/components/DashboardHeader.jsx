export default function DashboardHeader({ user, onLogout }) {
  return (
    <header className="app-header">
      <div className="brand">
        <h1>CareLink</h1>
        <span className="muted small">
          {user.role === "owner" ? "Owner dashboard" : "Helper dashboard"}
        </span>
      </div>

      <div className="header-user">
        <span className="user-name">{user.name}</span>
        <span className={`badge badge-role badge-${user.role}`}>{user.role}</span>
        <button type="button" className="btn btn-secondary" onClick={onLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}
