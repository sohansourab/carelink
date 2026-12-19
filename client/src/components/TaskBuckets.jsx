import { useState } from "react";

const SECTIONS = [
  { key: "missed", label: "Missed" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
];

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function TaskBuckets({ counts = {}, tasks = {}, onComplete }) {
  const [notes, setNotes] = useState({});
  const [busyTaskId, setBusyTaskId] = useState("");
  const [error, setError] = useState("");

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

  return (
    <div className="task-buckets">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {SECTIONS.map(({ key, label }) => {
        const list = tasks[key] || [];
        const count = counts[key] ?? list.length;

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

                  return (
                    <li key={task._id} className="task-item">
                      <div className="task-top">
                        <strong>{task.title}</strong>
                        <span className={`badge badge-${task.type}`}>{task.type}</span>
                      </div>

                      <p className="task-meta">Due {formatDateTime(task.dueAt)}</p>

                      {task.repeatDaily && (
                        <p className="task-meta repeat-indicator">Repeat daily</p>
                      )}

                      {task.status === "completed" && (
                        <div className="task-completion">
                          {task.completionNote && (
                            <p className="task-note">Note: {task.completionNote}</p>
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
