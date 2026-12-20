import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listParents } from "../api/client";
import AdherenceSummary from "../components/AdherenceSummary";
import DashboardHeader from "../components/DashboardHeader";
import NotesTimeline from "../components/NotesTimeline";
import TaskBuckets from "../components/TaskBuckets";
import { useParentData } from "../hooks/useParentData";

export default function HelperDashboard({ user, onLogout, emailVerified = true }) {
  const [parents, setParents] = useState([]);
  const [parentsLoading, setParentsLoading] = useState(true);
  const [parentsError, setParentsError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState("");

  const selectedParent = parents.find((parent) => parent._id === selectedId) || null;
  const {
    dashboard,
    notes,
    loading,
    error,
    reload,
    completeTask,
    snoozeTask,
    addNote,
    editNote,
    removeNote,
    hasMoreNotes,
    loadMoreNotes,
    loadingMoreNotes,
  } = useParentData(selectedId);

  useEffect(() => {
    let active = true;
    setParentsLoading(true);
    setParentsError("");

    listParents()
      .then((data) => {
        if (!active) return;
        setParents(data);
        setSelectedId((current) =>
          data.some((parent) => parent._id === current)
            ? current
            : data[0]?._id || ""
        );
      })
      .catch((err) => {
        if (active) setParentsError(err.message);
      })
      .finally(() => {
        if (active) setParentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="app-shell">
      <DashboardHeader
        user={user}
        onLogout={onLogout}
        emailVerified={emailVerified}
      />

      <div className="dashboard">
        {parentsLoading ? (
          <div className="card">
            <p className="muted">Loading assigned parents...</p>
          </div>
        ) : parentsError ? (
          <div className="card">
            <p className="error" role="alert">
              {parentsError}
            </p>
            <button
              type="button"
              className="btn btn-small btn-secondary"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        ) : parents.length === 0 ? (
          <div className="card empty-state">
            <h2>No parents assigned yet</h2>
            <p className="muted">
              When an owner assigns you as a helper using{" "}
              <strong>{user.email}</strong>, their parent will appear here.
            </p>
          </div>
        ) : (
          <div className="dashboard-body">
            <aside className="card sidebar">
              <div className="sidebar-header">
                <h2>Assigned parents</h2>
              </div>

              <ul className="parent-list">
                {parents.map((parent) => (
                  <li key={parent._id}>
                    <button
                      type="button"
                      className={`parent-option ${
                        parent._id === selectedId ? "selected" : ""
                      }`}
                      onClick={() => setSelectedId(parent._id)}
                    >
                      {parent.name}
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <main className="dashboard-main">
              {selectedParent && (
                <>
                  <section className="card parent-heading">
                    <div>
                      <h2>{selectedParent.name}</h2>
                      <p className="muted small">
                        {selectedParent.age != null && <>Age {selectedParent.age} · </>}
                        Timezone {selectedParent.timezone || "UTC"}
                      </p>
                    </div>
                    <Link
                      className="btn btn-small btn-secondary"
                      to={`/parents/${selectedParent._id}/summary`}
                    >
                      Doctor Summary
                    </Link>
                  </section>

                  <section className="card">
                    <h3>Emergency contacts</h3>
                    {selectedParent.emergencyContacts?.length ? (
                      <ul className="simple-list">
                        {selectedParent.emergencyContacts.map((contact, index) => (
                          <li key={`${contact.name}-${contact.phone}-${index}`}>
                            <strong>{contact.name}</strong>
                            <span className="muted"> ({contact.relation})</span> —{" "}
                            {contact.phone}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted small">No emergency contacts added.</p>
                    )}
                  </section>

                  <AdherenceSummary
                    parentId={selectedParent._id}
                    refreshKey={`${dashboard?.counts?.completed ?? 0}-${
                      dashboard?.counts?.missed ?? 0
                    }`}
                  />

                  {loading && (
                    <div className="card">
                      <p className="muted">Loading tasks and notes...</p>
                    </div>
                  )}

                  {error && !loading && (
                    <div className="card">
                      <p className="error" role="alert">
                        {error}
                      </p>
                      <button
                        type="button"
                        className="btn btn-small btn-secondary"
                        onClick={reload}
                      >
                        Try again
                      </button>
                    </div>
                  )}

                  {!loading && !error && dashboard && (
                    <>
                      <TaskBuckets
                        counts={dashboard.counts}
                        tasks={dashboard.tasks}
                        onComplete={completeTask}
                        onSnooze={snoozeTask}
                      />
                      <NotesTimeline
                        notes={notes}
                        onCreate={addNote}
                        onUpdate={editNote}
                        onDelete={removeNote}
                        currentUserId={user.id}
                        isOwner={false}
                        hasMore={hasMoreNotes}
                        onLoadMore={loadMoreNotes}
                        loadingMore={loadingMoreNotes}
                      />
                    </>
                  )}
                </>
              )}
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
