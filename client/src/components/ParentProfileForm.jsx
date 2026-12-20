import { useState } from "react";
import { updateParent } from "../api/client";
import { TIMEZONE_OPTIONS } from "../constants/timezones";

export default function ParentProfileForm({ parent, onSaved, onCancel }) {
  const primaryContact = parent.emergencyContacts?.[0] || {};

  const [name, setName] = useState(parent.name || "");
  const [age, setAge] = useState(
    parent.age != null ? String(parent.age) : ""
  );
  const [timezone, setTimezone] = useState(parent.timezone || "UTC");
  const [contactName, setContactName] = useState(primaryContact.name || "");
  const [contactPhone, setContactPhone] = useState(primaryContact.phone || "");
  const [contactRelation, setContactRelation] = useState(
    primaryContact.relation || ""
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Parent name is required.");
      return;
    }

    const payload = { name: name.trim(), timezone: timezone.trim() || "UTC" };

    if (age !== "") {
      const numericAge = Number(age);
      if (Number.isNaN(numericAge) || numericAge < 0) {
        setError("Age must be a positive number.");
        return;
      }
      payload.age = numericAge;
    } else {
      payload.age = null;
    }

    const contact = {
      name: contactName.trim(),
      phone: contactPhone.trim(),
      relation: contactRelation.trim(),
    };
    const hasAnyContact = Object.values(contact).some(Boolean);

    if (hasAnyContact && Object.values(contact).some((value) => !value)) {
      setError("Please complete all emergency contact fields, or leave them all blank.");
      return;
    }

    payload.emergencyContact = hasAnyContact ? contact : null;

    setSubmitting(true);
    try {
      const updated = await updateParent(parent._id, payload);
      onSaved(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="parent-form profile-form" onSubmit={handleSubmit}>
      <h3>Edit parent profile</h3>

      <div className="form-grid">
        <label className="field" htmlFor="edit-parent-name">
          Name
          <input
            id="edit-parent-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={submitting}
            required
          />
        </label>

        <label className="field" htmlFor="edit-parent-age">
          Age <span className="muted">(optional)</span>
          <input
            id="edit-parent-age"
            type="number"
            min="0"
            value={age}
            onChange={(event) => setAge(event.target.value)}
            disabled={submitting}
          />
        </label>

        <label className="field" htmlFor="edit-parent-timezone">
          Timezone
          <input
            id="edit-parent-timezone"
            type="text"
            list="edit-parent-timezone-options"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            placeholder="UTC"
            disabled={submitting}
          />
          <datalist id="edit-parent-timezone-options">
            {TIMEZONE_OPTIONS.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        </label>
      </div>

      <fieldset className="contact-fields">
        <legend>
          Emergency contact <span className="muted">(optional)</span>
        </legend>

        <label className="field" htmlFor="edit-contact-name">
          Contact name
          <input
            id="edit-contact-name"
            type="text"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            disabled={submitting}
          />
        </label>

        <label className="field" htmlFor="edit-contact-phone">
          Phone
          <input
            id="edit-contact-phone"
            type="tel"
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            disabled={submitting}
          />
        </label>

        <label className="field" htmlFor="edit-contact-relation">
          Relation
          <input
            id="edit-contact-relation"
            type="text"
            value={contactRelation}
            onChange={(event) => setContactRelation(event.target.value)}
            disabled={submitting}
          />
        </label>
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
