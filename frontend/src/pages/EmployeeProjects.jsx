import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios.js";
import Navbar from "../components/Navbar.jsx";

export default function EmployeeProjects() {
  const [projects, setProjects] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [projRes, inviteRes] = await Promise.all([
        api.get("/projects"),
        api.get("/projects/invites/mine"),
      ]);
      setProjects(projRes.data.projects);
      setInvites(inviteRes.data.invites);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load your projects");
    } finally {
      setLoading(false);
    }
  }

  async function respond(inviteId, action) {
    try {
      await api.post(`/projects/invites/${inviteId}/respond`, { action });
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || "Could not respond to invite");
    }
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="dashboard">
        <div className="dashboard-header">
          <div>
            <h1>Your projects</h1>
            <p className="dashboard-subtitle">Projects you've joined, and any pending invites.</p>
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}

        {invites.length > 0 && (
          <section className="invite-section">
            <h3>Pending invites</h3>
            {invites.map((inv) => (
              <div key={inv.id} className="invite-card">
                <div>
                  <strong>{inv.project_name}</strong>
                  {inv.project_description && <p>{inv.project_description}</p>}
                  <span className="empty-hint">Invited by {inv.invited_by_name}</span>
                </div>
                <div className="invite-actions">
                  <button className="btn btn-primary" onClick={() => respond(inv.id, "accept")}>
                    Accept
                  </button>
                  <button className="btn btn-ghost" onClick={() => respond(inv.id, "decline")}>
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {loading ? (
          <p className="page-loading">Loading…</p>
        ) : (
          <div className="project-grid">
            {projects.length === 0 && (
              <p className="empty-hint">You haven't joined any projects yet.</p>
            )}
            {projects.map((p) => (
              <button
                key={p.id}
                className="project-card"
                onClick={() => navigate(`/dashboard/projects/${p.id}`)}
              >
                <h3>{p.name}</h3>
                {p.description && <p className="project-card-desc">{p.description}</p>}
                <span className="project-card-meta">Owner: {p.owner_name}</span>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
