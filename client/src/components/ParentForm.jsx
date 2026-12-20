import { useState } from "react";
import { createParent } from "../api/client";
import { TIMEZONE_OPTIONS } from "../constants/timezones";

export default function ParentForm({ onCreated, onCancel }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactRelation, setContactRelation] = useState("");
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

    if (hasAnyContact) {
      payload.emergencyContacts = [contact];
    }

    setSubmitting(true);
    try {
      const parent = await createParent(payload);
      setName("");
      setAge("");
      setTimezone("UTC");
      setContactName("");
      setContactPhone("");
      setContactRelation("");
      onCreated(parent);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="parent-form" onSubmit={handleSubmit}>
      <h3>New parent</h3>

      <label className="field" htmlFor="parent-name">
        Name
        <input
          id="parent-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={submitting}
          required
        />
      </label>

      <label className="field" htmlFor="parent-age">
        Age <span className="muted">(optional)</span>
        <input
          id="parent-age"
          type="number"
          min="0"
          value={age}
          onChange={(event) => setAge(event.target.value)}
          disabled={submitting}
        />
      </label>

      <label className="field" htmlFor="parent-timezone">
        Timezone
        <input
          id="parent-timezone"
          type="text"
          list="parent-timezone-options"
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          placeholder="UTC"
          disabled={submitting}
        />
        <datalist id="parent-timezone-options">
          {TIMEZONE_OPTIONS.map((zone) => (
            <option key={zone} value={zone} />
          ))}
        </datalist>
      </label>

      <fieldset className="contact-fields">
        <legend>
          Emergency contact <span className="muted">(optional)</span>
        </legend>

        <label className="field" htmlFor="contact-name">
          Contact name
          <input
            id="contact-name"
            type="text"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            disabled={submitting}
          />
        </label>

        <label className="field" htmlFor="contact-phone">
          Phone
          <input
            id="contact-phone"
            type="tel"
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            disabled={submitting}
          />
        </label>

        <label className="field" htmlFor="contact-relation">
          Relation
          <input
            id="contact-relation"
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
          {submitting ? "Creating..." : "Create parent"}
        </button>
        {onCancel && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
