import React, { useState } from "react";
import api from "../api/axios.js";

export default function CreateTaskForm({ employees, onCreated, onClose }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "medium",
    deadline: "",
    assigned_to: employees[0]?.id || "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.assigned_to) {
      setError("Title and assignee are required");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await api.post("/tasks", form);
      onCreated(res.data.task);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create task");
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
        <h2>Assign a new task</h2>

        <form className="task-form" onSubmit={handleSubmit}>
          {error && <p className="form-error">{error}</p>}

          <label>
            Title
            <input
              type="text"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="e.g. Prepare client proposal"
            />
          </label>

          <label>
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Add details for the assignee…"
            />
          </label>

          <div className="form-row">
            <label>
              Priority
              <select value={form.priority} onChange={(e) => update("priority", e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>

            <label>
              Deadline
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => update("deadline", e.target.value)}
              />
            </label>
          </div>

          <label>
            Assign to
            <select
              value={form.assigned_to}
              onChange={(e) => update("assigned_to", e.target.value)}
            >
              {employees.length === 0 && <option value="">No employees yet</option>}
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.email})
                </option>
              ))}
            </select>
          </label>

          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create task"}
          </button>
        </form>
      </div>
    </div>
  );
}
