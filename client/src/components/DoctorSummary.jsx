import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getDashboard, getParent, listNotes } from "../api/client";

function formatDateTime(value, timeZone) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
}

export default function DoctorSummary() {
  const { parentId } = useParams();
  const [parent, setParent] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      getParent(parentId),
      getDashboard(parentId),
      listNotes(parentId, { limit: 5 }),
    ])
      .then(([parentData, dashboardData, notesResponse]) => {
        if (!active) return;
        setParent(parentData);
        setDashboard(dashboardData);
        setNotes(
          Array.isArray(notesResponse) ? notesResponse : notesResponse?.notes || []
        );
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
  }, [parentId]);

  const timezone = parent?.timezone || "UTC";
  const missed = dashboard?.tasks?.missed || [];
  const upcoming = dashboard?.tasks?.upcoming || [];
  const completed = dashboard?.tasks?.completed || [];
  const allTasks = [...missed, ...upcoming, ...completed];
  const missedMeds = missed.filter((task) => task.type === "medicine");
  const upcomingAppointments = upcoming.filter((task) => task.type === "doctor");
  const lowStockMeds = allTasks.filter(
    (task) => task.type === "medicine" && task.lowStock
  );

  return (
    <div className="doctor-summary-page">
      <header className="summary-header print-hide">
        <div className="brand">
          <h1>CareLink</h1>
          <span className="muted small">Doctor visit summary</span>
        </div>
        <div className="summary-actions">
          <Link to="/" className="btn btn-small btn-secondary">
            Back to dashboard
          </Link>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
        </div>
      </header>

      {loading && <p className="muted">Loading summary...</p>}

      {error && (
        <div className="card">
          <p className="error" role="alert">
            {error}
          </p>
        </div>
      )}

      {!loading && !error && parent && dashboard && (
        <main className="summary-sheet">
          <section className="card summary-card">
            <h2>{parent.name}</h2>
            <p className="muted small">
              {parent.age != null ? `Age ${parent.age} · ` : ""}
              Timezone {timezone}
            </p>
            <h3>Emergency contacts</h3>
            {parent.emergencyContacts?.length ? (
              <ul className="simple-list">
                {parent.emergencyContacts.map((contact, index) => (
                  <li key={`${contact.name}-${contact.phone}-${index}`}>
                    <strong>{contact.name}</strong>
                    <span className="muted"> ({contact.relation})</span> —{" "}
                    {contact.phone}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No emergency contacts on file.</p>
            )}
          </section>

          <section className="card summary-card">
            <h3>Missed medicines</h3>
            {missedMeds.length ? (
              <ul className="simple-list">
                {missedMeds.map((task) => (
                  <li key={task._id}>
                    <strong>{task.title}</strong> — due{" "}
                    {formatDateTime(task.dueAt, timezone)}
                    {typeof task.pillCount === "number" && (
                      <span className="muted"> · {task.pillCount} pills left</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No missed medicines.</p>
            )}
          </section>

          <section className="card summary-card">
            <h3>Upcoming appointments</h3>
            {upcomingAppointments.length ? (
              <ul className="simple-list">
                {upcomingAppointments.map((task) => (
                  <li key={task._id}>
                    <strong>{task.title}</strong> —{" "}
                    {formatDateTime(task.dueAt, timezone)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No upcoming doctor appointments.</p>
            )}
          </section>

          <section className="card summary-card">
            <h3>Low-stock medications</h3>
            {lowStockMeds.length ? (
              <ul className="simple-list">
                {lowStockMeds.map((task) => (
                  <li key={task._id}>
                    <strong>{task.title}</strong>
                    <span className="muted">
                      {" "}
                      — {task.pillCount ?? 0} pills left
                      {typeof task.refillThreshold === "number"
                        ? ` (refill threshold ${task.refillThreshold})`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No low-stock medications.</p>
            )}
          </section>

          <section className="card summary-card">
            <h3>Recent care notes</h3>
            {notes.length ? (
              <ul className="simple-list summary-notes">
                {notes.map((note) => (
                  <li key={note._id}>
                    <p className="note-body">{note.body}</p>
                    <p className="muted small">
                      {note.authorId?.name || "Unknown author"} ·{" "}
                      {formatDateTime(note.createdAt, timezone)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No care notes yet.</p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
