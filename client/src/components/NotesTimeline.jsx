import { useState } from "react";

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function NotesTimeline({ notes = [], onCreate }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
          {notes.map((note) => (
            <li key={note._id} className="note-item">
              <p className="note-body">{note.body}</p>
              <p className="note-meta">
                <strong>{note.authorId?.name || "Unknown author"}</strong>
                <span className={`badge badge-role badge-${note.authorId?.role}`}>
                  {note.authorId?.role}
                </span>
                <span className="muted">{formatDateTime(note.createdAt)}</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
