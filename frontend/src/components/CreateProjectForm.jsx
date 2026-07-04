import React, { useState } from "react";
import api from "../api/axios.js";

export default function CreateProjectForm({ onCreated, onClose }) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Project name is required");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await api.post("/projects", form);
      onCreated(res.data.project);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create project");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2>Create a new project</h2>

        <form className="task-form" onSubmit={handleSubmit}>
          {error && <p className="form-error">{error}</p>}

          <label>
            Project name
            <input
              type="text"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="e.g. Website redesign"
            />
          </label>

          <label>
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="What is this project about?"
            />
          </label>

          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create project"}
          </button>
        </form>
      </div>
    </div>
  );
}
