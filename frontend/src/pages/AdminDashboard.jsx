import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/axios.js";
import Navbar from "../components/Navbar.jsx";
import TaskCard from "../components/TaskCard.jsx";
import TaskModal from "../components/TaskModal.jsx";
import CreateTaskForm from "../components/CreateTaskForm.jsx";
import StatsPanel from "../components/StatsPanel.jsx";
import InviteMemberForm from "../components/InviteMemberForm.jsx";

export default function AdminDashboard() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [statsData, setStatsData] = useState({ overall: null, perEmployee: [] });
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (!loading) loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEmployee]);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [projRes, statsRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get("/tasks/stats/overview", { params: { project_id: projectId } }),
      ]);
      setProject(projRes.data.project);
      setMembers(projRes.data.members);
      setStatsData(statsRes.data);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this project");
    } finally {
      setLoading(false);
    }
  }

  async function loadTasks() {
    try {
      const params = { project_id: projectId };
      if (selectedEmployee) params.employee_id = selectedEmployee;
      const res = await api.get("/tasks", { params });
      setTasks(res.data.tasks);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load tasks");
    }
  }

  async function refreshStats() {
    const res = await api.get("/tasks/stats/overview", { params: { project_id: projectId } });
    setStatsData(res.data);
  }

  async function refreshMembers() {
    const res = await api.get(`/projects/${projectId}`);
    setMembers(res.data.members);
  }

  function handleTaskCreated(newTask) {
    setShowCreateForm(false);
    setTasks((prev) => [newTask, ...prev]);
    refreshStats();
  }

  function handleTaskUpdated() {
    loadTasks();
    refreshStats();
  }

  const columns = {
    todo: tasks.filter((t) => t.status === "todo"),
    in_progress: tasks.filter((t) => t.status === "in_progress"),
    done: tasks.filter((t) => t.status === "done"),
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="dashboard">
        <Link to="/admin" className="back-link">
          ← All projects
        </Link>

        <div className="dashboard-header">
          <div>
            <h1>{project?.name || "Project"}</h1>
            <p className="dashboard-subtitle">
              {project?.description || "Track progress across the team."}
            </p>
          </div>
          <div className="dashboard-actions">
            <button className="btn btn-ghost" onClick={() => setShowInvite(true)}>
              Invite member
            </button>
            <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
              + Assign task
            </button>
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
        {loading ? (
          <p className="page-loading">Loading…</p>
        ) : (
          <>
            <StatsPanel
              overall={statsData.overall}
              perEmployee={statsData.perEmployee}
              selectedEmployee={selectedEmployee}
              onSelectEmployee={setSelectedEmployee}
            />

            <div className="board">
              {[
                ["todo", "To do"],
                ["in_progress", "In process"],
                ["done", "Done"],
              ].map(([key, label]) => (
                <div className="board-column" key={key}>
                  <div className="board-column-header">
                    <h3>{label}</h3>
                    <span className="board-count">{columns[key].length}</span>
                  </div>
                  <div className="board-column-body">
                    {columns[key].length === 0 && <p className="empty-hint">Nothing here.</p>}
                    {columns[key].map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        showAssignee
                        onOpen={(t) => setActiveTaskId(t.id)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {showCreateForm && (
        <CreateTaskForm
          projectId={projectId}
          members={members}
          onCreated={handleTaskCreated}
          onClose={() => setShowCreateForm(false)}
        />
      )}

      {showInvite && (
        <div className="modal-overlay" onClick={() => setShowInvite(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowInvite(false)} aria-label="Close">
              ×
            </button>
            <h2>Invite a member</h2>
            <p className="dashboard-subtitle">
              They need an employee account already — ask them to register first if they don't
              have one.
            </p>
            <InviteMemberForm projectId={projectId} onInvited={refreshMembers} />

            <div className="modal-section">
              <h4>Current members</h4>
              {members.length === 0 && <p className="empty-hint">No members yet.</p>}
              <ul className="member-list">
                {members.map((m) => (
                  <li key={m.id}>
                    {m.name} ({m.email})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {activeTaskId && (
        <TaskModal
          taskId={activeTaskId}
          onClose={() => setActiveTaskId(null)}
          onTaskUpdated={handleTaskUpdated}
        />
      )}
    </div>
  );
}
