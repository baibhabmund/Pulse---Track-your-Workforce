import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/axios.js";
import Navbar from "../components/Navbar.jsx";
import TaskCard from "../components/TaskCard.jsx";
import TaskModal from "../components/TaskModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get("/tasks", { params: { project_id: projectId } }),
      ]);
      setProject(projRes.data.project);
      setTasks(taskRes.data.tasks);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load your tasks");
    } finally {
      setLoading(false);
    }
  }

  async function loadTasks() {
    try {
      const res = await api.get("/tasks", { params: { project_id: projectId } });
      setTasks(res.data.tasks);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load your tasks");
    }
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
        <Link to="/dashboard" className="back-link">
          ← My projects
        </Link>

        <div className="dashboard-header">
          <div>
            <h1>{project?.name || `Hi ${user?.name?.split(" ")[0]}`}</h1>
            <p className="dashboard-subtitle">Here's what's on your plate for this project.</p>
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
        {loading ? (
          <p className="page-loading">Loading…</p>
        ) : (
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
                    <TaskCard key={task.id} task={task} onOpen={(t) => setActiveTaskId(t.id)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {activeTaskId && (
        <TaskModal
          taskId={activeTaskId}
          onClose={() => setActiveTaskId(null)}
          onTaskUpdated={loadTasks}
        />
      )}
    </div>
  );
}
