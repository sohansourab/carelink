import { useState } from "react";

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function NotesTimeline({
  notes = [],
  onCreate,
  onUpdate,
  onDelete,
  currentUserId,
  isOwner = false,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [editBody, setEditBody] = useState("");
  const [busyNoteId, setBusyNoteId] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const text = body.trim();
    if (!text) {
      setError("Please write a note before saving.");
      return;
    }

    setSubmitting(true);
    try {
      await onCreate(text);
      setBody("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(note) {
    setError("");
    setEditingId(note._id);
    setEditBody(note.body || "");
  }

  function cancelEdit() {
    setEditingId("");
    setError("");
  }

  async function handleSaveEdit(event, noteId) {
    event.preventDefault();
    setError("");

    const text = editBody.trim();
    if (!text) {
      setError("Note cannot be empty.");
      return;
    }

    setBusyNoteId(noteId);
    try {
      await onUpdate(noteId, text);
      setEditingId("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyNoteId("");
    }
  }

  async function handleDelete(note) {
    setError("");
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this care note?")
    ) {
      return;
    }

    setBusyNoteId(note._id);
    try {
      await onDelete(note._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyNoteId("");
    }
  }

  async function handleLoadMore() {
    setError("");
    try {
      await onLoadMore();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card notes-card">
      <h3>Care notes</h3>

      <form className="note-form" onSubmit={handleSubmit}>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Share an update about this parent..."
          aria-label="Care note"
          rows={3}
          disabled={submitting}
        />
        <div className="note-form-footer">
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? "Saving..." : "Add note"}
          </button>
        </div>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {notes.length === 0 ? (
        <p className="muted">No care notes yet.</p>
      ) : (
        <ol className="notes-list">
          {notes.map((note) => {
            const authorId = note.authorId?._id || note.authorId;
            const canEdit = Boolean(onUpdate) && authorId === currentUserId;
            const canDelete =
              Boolean(onDelete) && (canEdit || isOwner);
            const isEditing = editingId === note._id;
            const isBusy = busyNoteId === note._id;

            return (
              <li key={note._id} className="note-item">
                {isEditing ? (
                  <form
                    className="inline-edit-form"
                    onSubmit={(event) => handleSaveEdit(event, note._id)}
                  >
                    <textarea
                      value={editBody}
                      onChange={(event) => setEditBody(event.target.value)}
                      aria-label={`Edit note by ${
                        note.authorId?.name || "Unknown author"
                      }`}
                      rows={3}
                      disabled={isBusy}
                    />
                    <div className="item-actions">
                      <button
                        type="submit"
                        className="btn btn-small"
                        disabled={isBusy}
                      >
                        {isBusy ? "Saving..." : "Save note"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-small btn-secondary"
                        onClick={cancelEdit}
                        disabled={isBusy}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="note-body">{note.body}</p>
                    <div className="note-footer">
                      <p className="note-meta">
                        <strong>{note.authorId?.name || "Unknown author"}</strong>
                        <span
                          className={`badge badge-role badge-${note.authorId?.role}`}
                        >
                          {note.authorId?.role}
                        </span>
                        <span className="muted">
                          {formatDateTime(note.createdAt)}
                        </span>
                      </p>

                      {(canEdit || canDelete) && (
                        <div className="item-actions">
                          {canEdit && (
                            <button
                              type="button"
                              className="btn btn-small btn-secondary"
                              onClick={() => startEdit(note)}
                              disabled={isBusy}
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="btn btn-small btn-danger"
                              onClick={() => handleDelete(note)}
                              disabled={isBusy}
                            >
                              {isBusy ? "Deleting..." : "Delete"}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {hasMore && onLoadMore && (
        <div className="load-more-row">
          <button
            type="button"
            className="btn btn-small btn-secondary"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading..." : "Load more notes"}
          </button>
        </div>
      )}
    </section>
  );
}
