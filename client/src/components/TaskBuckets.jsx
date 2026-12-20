import { useState } from "react";

const SECTIONS = [
  { key: "missed", label: "Missed" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
];

const FILTERS = [
  { key: "all", label: "All" },
  { key: "medicine", label: "Medicine" },
  { key: "doctor", label: "Doctor" },
];

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function toDateTimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function TaskBuckets({
  counts = {},
  tasks = {},
  onComplete,
  onUpdate,
  onDelete,
  onSnooze,
  canManage = false,
}) {
  const [notes, setNotes] = useState({});
  const [busyTaskId, setBusyTaskId] = useState("");
  const [busyActionId, setBusyActionId] = useState("");
  const [snoozeKey, setSnoozeKey] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({
    title: "",
    type: "medicine",
    dueAt: "",
    repeatDaily: false,
    pillCount: "",
    refillThreshold: "",
  });

  async function handleDone(taskId) {
    setError("");
    setBusyTaskId(taskId);
    try {
      await onComplete(taskId, notes[taskId] || "");
      setNotes((prev) => ({ ...prev, [taskId]: "" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyTaskId("");
    }
  }

  async function handleSnooze(taskId, minutes) {
    setError("");
    const key = `${taskId}:${minutes}`;
    setSnoozeKey(key);
    try {
      await onSnooze(taskId, minutes);
    } catch (err) {
      setError(err.message);
    } finally {
      setSnoozeKey("");
    }
  }

  function startEdit(task) {
    setError("");
    setEditingId(task._id);
    setEditForm({
      title: task.title || "",
      type: task.type || "medicine",
      dueAt: toDateTimeLocal(task.dueAt),
      repeatDaily: Boolean(task.repeatDaily),
      pillCount: task.pillCount != null ? String(task.pillCount) : "",
      refillThreshold:
        task.refillThreshold != null ? String(task.refillThreshold) : "",
    });
  }

  function cancelEdit() {
    setEditingId("");
    setError("");
  }

  async function handleSaveEdit(event, taskId) {
    event.preventDefault();
    setError("");

    if (!editForm.title.trim()) {
      setError("Task title is required.");
      return;
    }

    const due = new Date(editForm.dueAt);
    if (!editForm.dueAt || Number.isNaN(due.getTime())) {
      setError("Please enter a valid due date and time.");
      return;
    }

    const payload = {
      title: editForm.title.trim(),
      type: editForm.type,
      dueAt: due.toISOString(),
      repeatDaily: editForm.repeatDaily,
    };

    if (editForm.type === "medicine") {
      for (const [field, label] of [
        ["pillCount", "Pill count"],
        ["refillThreshold", "Refill threshold"],
      ]) {
        const raw = editForm[field].trim();
        if (raw === "") continue;
        const numericValue = Number(raw);
        if (!Number.isInteger(numericValue) || numericValue < 0) {
          setError(`${label} must be a non-negative whole number.`);
          return;
        }
        payload[field] = numericValue;
      }
    }

    setBusyActionId(taskId);
    try {
      await onUpdate(taskId, payload);
      setEditingId("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyActionId("");
    }
  }

  async function handleDelete(task) {
    setError("");
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete task "${task.title}"?`)
    ) {
      return;
    }

    setBusyActionId(task._id);
    try {
      await onDelete(task._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyActionId("");
    }
  }

  function matchesFilter(task) {
    return filter === "all" || task.type === filter;
  }

  return (
    <div className="task-buckets">
      <div className="task-toolbar">
        <span className="task-toolbar-label">Filter tasks</span>
        <div className="filter-tabs" role="group" aria-label="Filter tasks by type">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`filter-tab ${filter === key ? "active" : ""}`}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {SECTIONS.map(({ key, label }) => {
        const allList = tasks[key] || [];
        const list = allList.filter(matchesFilter);
        const count = filter === "all" ? counts[key] ?? list.length : list.length;

        return (
          <section key={key} className={`bucket bucket-${key}`}>
            <h3 className="bucket-title">
              {label} <span className="bucket-count">{count}</span>
            </h3>

            {list.length === 0 ? (
              <p className="muted small">No {label.toLowerCase()} tasks.</p>
            ) : (
              <ul className="task-list">
                {list.map((task) => {
                  const isBusy = busyTaskId === task._id;
                  const isActionBusy = busyActionId === task._id;
                  const isEditing = editingId === task._id;

                  return (
                    <li key={task._id} className="task-item">
                      {isEditing ? (
                        <form
                          className="inline-edit-form"
                          onSubmit={(event) => handleSaveEdit(event, task._id)}
                        >
                          <div className="form-grid">
                            <label className="field">
                              Title
                              <input
                                type="text"
                                value={editForm.title}
                                onChange={(event) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    title: event.target.value,
                                  }))
                                }
                                disabled={isActionBusy}
                                required
                              />
                            </label>

                            <label className="field">
                              Type
                              <select
                                value={editForm.type}
                                onChange={(event) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    type: event.target.value,
                                  }))
                                }
                                disabled={isActionBusy}
                              >
                                <option value="medicine">Medicine</option>
                                <option value="doctor">Doctor</option>
                              </select>
                            </label>

                            <label className="field">
                              Due date &amp; time
                              <input
                                type="datetime-local"
                                value={editForm.dueAt}
                                onChange={(event) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    dueAt: event.target.value,
                                  }))
                                }
                                disabled={isActionBusy}
                                required
                              />
                            </label>

                            {editForm.type === "medicine" && (
                              <>
                                <label className="field">
                                  Pill count <span className="muted">(optional)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editForm.pillCount}
                                    onChange={(event) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        pillCount: event.target.value,
                                      }))
                                    }
                                    disabled={isActionBusy}
                                  />
                                </label>

                                <label className="field">
                                  Refill threshold{" "}
                                  <span className="muted">(optional)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editForm.refillThreshold}
                                    onChange={(event) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        refillThreshold: event.target.value,
                                      }))
                                    }
                                    disabled={isActionBusy}
                                  />
                                </label>
                              </>
                            )}
                          </div>

                          <div className="task-form-footer">
                            <label className="checkbox-field">
                              <input
                                type="checkbox"
                                checked={editForm.repeatDaily}
                                onChange={(event) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    repeatDaily: event.target.checked,
                                  }))
                                }
                                disabled={isActionBusy}
                              />
                              Repeat daily
                            </label>

                            <div className="item-actions">
                              <button
                                type="submit"
                                className="btn btn-small"
                                disabled={isActionBusy}
                              >
                                {isActionBusy ? "Saving..." : "Save"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-small btn-secondary"
                                onClick={cancelEdit}
                                disabled={isActionBusy}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="task-top">
                            <strong>{task.title}</strong>
                            <div className="task-badges">
                              {task.type === "medicine" &&
                                (task.lowStock ||
                                  (typeof task.pillCount === "number" &&
                                    typeof task.refillThreshold === "number" &&
                                    task.pillCount <= task.refillThreshold)) && (
                                  <span className="badge badge-low-stock">
                                    Low Stock
                                  </span>
                                )}
                              <span className={`badge badge-${task.type}`}>
                                {task.type}
                              </span>
                            </div>
                          </div>

                          <p className="task-meta">
                            Due {formatDateTime(task.dueAt)}
                          </p>

                          {typeof task.pillCount === "number" && (
                            <p className="task-meta">
                              Pills left: {task.pillCount}
                              {typeof task.refillThreshold === "number"
                                ? ` · Refill at ${task.refillThreshold}`
                                : ""}
                            </p>
                          )}

                          {task.repeatDaily && (
                            <p className="task-meta repeat-indicator">
                              Repeat daily
                            </p>
                          )}

                          {task.status === "completed" && (
                            <div className="task-completion">
                              {task.completionNote && (
                                <p className="task-note">
                                  Note: {task.completionNote}
                                </p>
                              )}
                              {task.completedAt && (
                                <p className="task-meta">
                                  Completed {formatDateTime(task.completedAt)}
                                </p>
                              )}
                            </div>
                          )}

                          {task.status === "pending" && (
                            <div className="task-done-row">
                              <input
                                type="text"
                                value={notes[task._id] || ""}
                                onChange={(event) =>
                                  setNotes((prev) => ({
                                    ...prev,
                                    [task._id]: event.target.value,
                                  }))
                                }
                                placeholder="Optional note"
                                aria-label={`Completion note for ${task.title}`}
                                disabled={isBusy}
                              />
                              <button
                                type="button"
                                className="btn btn-small"
                                onClick={() => handleDone(task._id)}
                                disabled={isBusy}
                              >
                                {isBusy ? "Saving..." : "Mark done"}
                              </button>
                            </div>
                          )}

                          {task.status === "pending" && onSnooze && (
                            <div className="snooze-row">
                              <span className="muted small">Snooze:</span>
                              <button
                                type="button"
                                className="btn btn-small btn-secondary"
                                onClick={() => handleSnooze(task._id, 30)}
                                disabled={Boolean(snoozeKey)}
                              >
                                {snoozeKey === `${task._id}:30`
                                  ? "Snoozing..."
                                  : "Snooze +30m"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-small btn-secondary"
                                onClick={() => handleSnooze(task._id, 60)}
                                disabled={Boolean(snoozeKey)}
                              >
                                {snoozeKey === `${task._id}:60`
                                  ? "Snoozing..."
                                  : "Snooze +1h"}
                              </button>
                            </div>
                          )}

                          {canManage && (onUpdate || onDelete) && (
                            <div className="item-actions">
                              {onUpdate && (
                                <button
                                  type="button"
                                  className="btn btn-small btn-secondary"
                                  onClick={() => startEdit(task)}
                                  disabled={isActionBusy}
                                >
                                  Edit
                                </button>
                              )}
                              {onDelete && (
                                <button
                                  type="button"
                                  className="btn btn-small btn-danger"
                                  onClick={() => handleDelete(task)}
                                  disabled={isActionBusy}
                                >
                                  {isActionBusy ? "Deleting..." : "Delete"}
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
