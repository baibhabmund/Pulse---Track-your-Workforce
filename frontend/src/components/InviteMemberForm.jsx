import React, { useState } from "react";
import api from "../api/axios.js";

export default function InviteMemberForm({ projectId, onInvited }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Enter an email address");
      return;
    }
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.post(`/projects/${projectId}/invite`, { email });
      setMessage(`Invite sent to ${email}`);
      setEmail("");
      onInvited?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send invite");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="invite-form" onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="employee@company.com"
      />
      <button className="btn btn-primary" type="submit" disabled={submitting}>
        {submitting ? "Sending…" : "Invite"}
      </button>
      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}
    </form>
  );
}
