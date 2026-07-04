import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios.js";
import Navbar from "../components/Navbar.jsx";
import CreateProjectForm from "../components/CreateProjectForm.jsx";

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/projects");
      setProjects(res.data.projects);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load projects");
    } finally {
      setLoading(false);
    }
  }

  function handleCreated(project) {
    setShowCreateForm(false);
    navigate(`/admin/projects/${project.id}`);
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="dashboard">
        <div className="dashboard-header">
          <div>
            <h1>Your projects</h1>
            <p className="dashboard-subtitle">Create a project, then invite employees to join it.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
            + New project
          </button>
        </div>

        {error && <p className="form-error">{error}</p>}
        {loading ? (
          <p className="page-loading">Loading…</p>
        ) : (
          <div className="project-grid">
            {projects.length === 0 && (
              <p className="empty-hint">No projects yet. Create your first one.</p>
            )}
            {projects.map((p) => (
              <button
                key={p.id}
                className="project-card"
                onClick={() => navigate(`/admin/projects/${p.id}`)}
              >
                <h3>{p.name}</h3>
                {p.description && <p className="project-card-desc">{p.description}</p>}
                <span className="project-card-meta">{p.member_count} member(s)</span>
              </button>
            ))}
          </div>
        )}
      </main>

      {showCreateForm && (
        <CreateProjectForm onCreated={handleCreated} onClose={() => setShowCreateForm(false)} />
      )}
    </div>
  );
}
