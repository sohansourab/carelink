import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  assignHelper,
  createInvite,
  createTask,
  listParents,
  removeHelper,
} from "../api/client";
import AdherenceSummary from "../components/AdherenceSummary";
import DashboardHeader from "../components/DashboardHeader";
import NotesTimeline from "../components/NotesTimeline";
import ParentForm from "../components/ParentForm";
import ParentProfileForm from "../components/ParentProfileForm";
import TaskBuckets from "../components/TaskBuckets";
import { useParentData } from "../hooks/useParentData";

export default function OwnerDashboard({ user, onLogout, emailVerified = true }) {
  const [parents, setParents] = useState([]);
  const [parentsLoading, setParentsLoading] = useState(true);
  const [parentsError, setParentsError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [showParentForm, setShowParentForm] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);

  const [helperEmail, setHelperEmail] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [removingHelperId, setRemovingHelperId] = useState("");
  const [assignError, setAssignError] = useState("");
  const [assignMessage, setAssignMessage] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskType, setTaskType] = useState("medicine");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [taskRepeatDaily, setTaskRepeatDaily] = useState(false);
  const [taskPillCount, setTaskPillCount] = useState("");
  const [taskRefillThreshold, setTaskRefillThreshold] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [taskMessage, setTaskMessage] = useState("");

  const [inviteLink, setInviteLink] = useState("");
  const [inviteCreating, setInviteCreating] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);

  const selectedParent = parents.find((parent) => parent._id === selectedId) || null;
  const {
    dashboard,
    notes,
    loading,
    error,
    reload,
    refreshDashboard,
    completeTask,
    editTask,
    removeTask,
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

  useEffect(() => {
    setHelperEmail("");
    setAssignError("");
    setAssignMessage("");
    setTaskTitle("");
    setTaskType("medicine");
    setTaskDueAt("");
    setTaskRepeatDaily(false);
    setTaskPillCount("");
    setTaskRefillThreshold("");
    setTaskError("");
    setTaskMessage("");
    setInviteLink("");
    setInviteError("");
    setInviteCopied(false);
    setShowProfileForm(false);
  }, [selectedId]);

  async function refreshParents(preferredId) {
    const data = await listParents();
    setParents(data);
    setSelectedId((current) => {
      const wanted = preferredId || current;
      return data.some((parent) => parent._id === wanted)
        ? wanted
        : data[0]?._id || "";
    });
    return data;
  }

  async function handleParentCreated(parent) {
    setParentsError("");
    setShowParentForm(false);
    try {
      await refreshParents(parent._id);
    } catch (err) {
      setParentsError(err.message);
    }
  }

  async function handleAssignHelper(event) {
    event.preventDefault();
    setAssignError("");
    setAssignMessage("");

    const email = helperEmail.trim();
    if (!email) {
      setAssignError("Helper email is required.");
      return;
    }

    setAssigning(true);
    try {
      await assignHelper(selectedId, email);
      await refreshParents(selectedId);
      setHelperEmail("");
      setAssignMessage("Helper assigned.");
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  }

  async function handleRemoveHelper(helperId) {
    setAssignError("");
    setAssignMessage("");

    if (
      typeof window !== "undefined" &&
      !window.confirm("Remove this helper from the parent?")
    ) {
      return;
    }

    setRemovingHelperId(helperId);
    try {
      await removeHelper(selectedId, helperId);
      await refreshParents(selectedId);
      setAssignMessage("Helper removed.");
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setRemovingHelperId("");
    }
  }

  async function handleParentUpdated(updated) {
    setParentsError("");
    setShowProfileForm(false);
    try {
      await refreshParents(updated._id);
      await refreshDashboard();
    } catch (err) {
      setParentsError(err.message);
    }
  }

  async function handleCreateInvite() {
    setInviteError("");
    setInviteCopied(false);
    setInviteCreating(true);
    try {
      const invite = await createInvite(selectedId);
      setInviteLink(
        `${window.location.origin}/invite/${encodeURIComponent(invite.token)}`
      );
    } catch (err) {
      setInviteError(err.message);
    } finally {
      setInviteCreating(false);
    }
  }

  async function handleCopyInvite() {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
    } catch {
      setInviteCopied(false);
    }
  }

  async function handleCreateTask(event) {
    event.preventDefault();
    setTaskError("");
    setTaskMessage("");

    if (!taskTitle.trim()) {
      setTaskError("Task title is required.");
      return;
    }

    if (!taskDueAt) {
      setTaskError("Due date and time is required.");
      return;
    }

    const due = new Date(taskDueAt);
    if (Number.isNaN(due.getTime())) {
      setTaskError("Please enter a valid due date and time.");
      return;
    }

    const payload = {
      title: taskTitle.trim(),
      type: taskType,
      dueAt: due.toISOString(),
      repeatDaily: taskRepeatDaily,
    };

    if (taskType === "medicine") {
      for (const [raw, field, label] of [
        [taskPillCount, "pillCount", "Pill count"],
        [taskRefillThreshold, "refillThreshold", "Refill threshold"],
      ]) {
        const value = raw.trim();
        if (value === "") continue;
        const numericValue = Number(value);
        if (!Number.isInteger(numericValue) || numericValue < 0) {
          setTaskError(`${label} must be a non-negative whole number.`);
          return;
        }
        payload[field] = numericValue;
      }
    }

    setCreatingTask(true);
    try {
      await createTask(selectedId, payload);
      await refreshDashboard();
      setTaskTitle("");
      setTaskDueAt("");
      setTaskRepeatDaily(false);
      setTaskPillCount("");
      setTaskRefillThreshold("");
      setTaskMessage("Task added.");
    } catch (err) {
      setTaskError(err.message);
    } finally {
      setCreatingTask(false);
    }
  }

  return (
    <div className="app-shell">
      <DashboardHeader
        user={user}
        onLogout={onLogout}
        emailVerified={emailVerified}
      />

      <div className="dashboard">
        <div className="dashboard-body">
          <aside className="card sidebar">
            <div className="sidebar-header">
              <h2>Parents</h2>
              <button
                type="button"
                className="btn btn-small btn-secondary"
                onClick={() => setShowParentForm((visible) => !visible)}
              >
                {showParentForm ? "Close form" : "Add parent"}
              </button>
            </div>

            {showParentForm && (
              <ParentForm
                onCreated={handleParentCreated}
                onCancel={() => setShowParentForm(false)}
              />
            )}

            {parentsError && (
              <>
                <p className="error" role="alert">
                  {parentsError}
                </p>
                <button
                  type="button"
                  className="btn btn-small btn-secondary"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  Retry
                </button>
              </>
            )}

            {parentsLoading ? (
              <p className="muted">Loading parents...</p>
            ) : parents.length === 0 ? (
              <p className="muted small">
                No parents yet. Add a parent to get started.
              </p>
            ) : (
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
            )}
          </aside>

          <main className="dashboard-main">
            {parentsLoading ? (
              <div className="card">
                <p className="muted">Loading parent details...</p>
              </div>
            ) : !selectedParent ? (
              <div className="card empty-state">
                <h2>No parent selected</h2>
                <p className="muted">
                  Use the Add parent button to create a care profile and start
                  adding tasks and notes.
                </p>
              </div>
            ) : (
              <>
                <section className="card parent-heading">
                  <div>
                    <h2>{selectedParent.name}</h2>
                    <p className="muted small">
                      {selectedParent.age != null && <>Age {selectedParent.age} · </>}
                      Timezone {selectedParent.timezone || "UTC"}
                    </p>
                  </div>
                  <div className="parent-heading-actions">
                    <Link
                      className="btn btn-small btn-secondary"
                      to={`/parents/${selectedParent._id}/summary`}
                    >
                      Doctor Summary
                    </Link>
                    <button
                      type="button"
                      className="btn btn-small btn-secondary"
                      onClick={() => setShowProfileForm((visible) => !visible)}
                    >
                      {showProfileForm ? "Close edit" : "Edit profile"}
                    </button>
                  </div>
                </section>

                {showProfileForm && (
                  <section className="card">
                    <ParentProfileForm
                      key={selectedParent._id}
                      parent={selectedParent}
                      onSaved={handleParentUpdated}
                      onCancel={() => setShowProfileForm(false)}
                    />
                  </section>
                )}

                <div className="info-grid">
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

                  <section className="card">
                    <h3>Assigned helpers</h3>
                    {selectedParent.helperIds?.length ? (
                      <ul className="simple-list helper-list">
                        {selectedParent.helperIds.map((helper) => {
                          const isRemoving = removingHelperId === helper._id;
                          return (
                            <li key={helper._id} className="helper-row">
                              <span>
                                <strong>{helper.name}</strong>{" "}
                                <span className="muted">{helper.email}</span>
                              </span>
                              <button
                                type="button"
                                className="btn btn-small btn-danger"
                                onClick={() => handleRemoveHelper(helper._id)}
                                disabled={
                                  Boolean(removingHelperId) || assigning
                                }
                                aria-label={`Remove helper ${helper.name}`}
                              >
                                {isRemoving ? "Removing..." : "Remove"}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="muted small">No helpers assigned yet.</p>
                    )}

                    <form className="assign-form" onSubmit={handleAssignHelper}>
                      <label className="field" htmlFor="helper-email">
                        Assign helper by email
                        <input
                          id="helper-email"
                          type="email"
                          value={helperEmail}
                          onChange={(event) => setHelperEmail(event.target.value)}
                          placeholder="helper@example.com"
                          disabled={assigning}
                          required
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn btn-small"
                        disabled={assigning}
                      >
                        {assigning ? "Assigning..." : "Assign helper"}
                      </button>
                    </form>

                    {assignError && (
                      <p className="error" role="alert">
                        {assignError}
                      </p>
                    )}
                    {assignMessage && (
                      <p className="success" role="status">
                        {assignMessage}
                      </p>
                    )}

                    <div className="invite-box">
                      <button
                        type="button"
                        className="btn btn-small btn-secondary"
                        onClick={handleCreateInvite}
                        disabled={inviteCreating}
                      >
                        {inviteCreating
                          ? "Generating..."
                          : "Generate Invite Link"}
                      </button>

                      {inviteError && (
                        <p className="error" role="alert">
                          {inviteError}
                        </p>
                      )}

                      {inviteLink && (
                        <div className="invite-link-row">
                          <input
                            type="text"
                            readOnly
                            value={inviteLink}
                            aria-label="Helper invite link"
                            onFocus={(event) => event.target.select()}
                          />
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={handleCopyInvite}
                          >
                            {inviteCopied ? "Copied!" : "Copy link"}
                          </button>
                        </div>
                      )}

                      <p className="muted small">
                        Single-use invite link that expires in 48 hours.
                      </p>
                    </div>
                  </section>
                </div>

                <AdherenceSummary
                  parentId={selectedParent._id}
                  refreshKey={`${dashboard?.counts?.completed ?? 0}-${
                    dashboard?.counts?.missed ?? 0
                  }`}
                />

                <section className="card">
                  <h3>Add task</h3>
                  <form className="task-form" onSubmit={handleCreateTask}>
                    <div className="form-grid">
                      <label className="field" htmlFor="task-title">
                        Title
                        <input
                          id="task-title"
                          type="text"
                          value={taskTitle}
                          onChange={(event) => setTaskTitle(event.target.value)}
                          disabled={creatingTask}
                          required
                        />
                      </label>

                      <label className="field" htmlFor="task-type">
                        Type
                        <select
                          id="task-type"
                          value={taskType}
                          onChange={(event) => setTaskType(event.target.value)}
                          disabled={creatingTask}
                        >
                          <option value="medicine">Medicine</option>
                          <option value="doctor">Doctor</option>
                        </select>
                      </label>

                      <label className="field" htmlFor="task-due">
                        Due date &amp; time
                        <input
                          id="task-due"
                          type="datetime-local"
                          value={taskDueAt}
                          onChange={(event) => setTaskDueAt(event.target.value)}
                          disabled={creatingTask}
                          required
                        />
                      </label>

                      {taskType === "medicine" && (
                        <>
                          <label className="field" htmlFor="task-pill-count">
                            Pill count <span className="muted">(optional)</span>
                            <input
                              id="task-pill-count"
                              type="number"
                              min="0"
                              step="1"
                              value={taskPillCount}
                              onChange={(event) =>
                                setTaskPillCount(event.target.value)
                              }
                              disabled={creatingTask}
                            />
                          </label>

                          <label
                            className="field"
                            htmlFor="task-refill-threshold"
                          >
                            Refill threshold{" "}
                            <span className="muted">(optional)</span>
                            <input
                              id="task-refill-threshold"
                              type="number"
                              min="0"
                              step="1"
                              value={taskRefillThreshold}
                              onChange={(event) =>
                                setTaskRefillThreshold(event.target.value)
                              }
                              disabled={creatingTask}
                            />
                          </label>
                        </>
                      )}
                    </div>

                    <div className="task-form-footer">
                      <label className="checkbox-field" htmlFor="task-repeat">
                        <input
                          id="task-repeat"
                          type="checkbox"
                          checked={taskRepeatDaily}
                          onChange={(event) =>
                            setTaskRepeatDaily(event.target.checked)
                          }
                          disabled={creatingTask}
                        />
                        Repeat daily
                      </label>

                      <button type="submit" className="btn" disabled={creatingTask}>
                        {creatingTask ? "Adding..." : "Add task"}
                      </button>
                    </div>
                  </form>

                  {taskError && (
                    <p className="error" role="alert">
                      {taskError}
                    </p>
                  )}
                  {taskMessage && (
                    <p className="success" role="status">
                      {taskMessage}
                    </p>
                  )}
                </section>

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
                      onUpdate={editTask}
                      onDelete={removeTask}
                      onSnooze={snoozeTask}
                      canManage
                    />
                    <NotesTimeline
                      notes={notes}
                      onCreate={addNote}
                      onUpdate={editNote}
                      onDelete={removeNote}
                      currentUserId={user.id}
                      isOwner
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
      </div>
    </div>
  );
}
