import React, { useEffect, useState } from "react";
import api from "../api/axios.js";
import Navbar from "../components/Navbar.jsx";
import TaskCard from "../components/TaskCard.jsx";
import TaskModal from "../components/TaskModal.jsx";
import CreateTaskForm from "../components/CreateTaskForm.jsx";
import StatsPanel from "../components/StatsPanel.jsx";

export default function AdminDashboard() {
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [statsData, setStatsData] = useState({ overall: null, perEmployee: [] });
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [selectedEmployee]);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [empRes, statsRes] = await Promise.all([
        api.get("/users/employees"),
        api.get("/tasks/stats/overview"),
      ]);
      setEmployees(empRes.data.employees);
      setStatsData(statsRes.data);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.message || "Could not load dashboard data");
    } finally {
      setLoading(false);
    }
  }

  async function loadTasks() {
    try {
      const params = selectedEmployee ? { employee_id: selectedEmployee } : {};
      const res = await api.get("/tasks", { params });
      setTasks(res.data.tasks);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load tasks");
    }
  }

  async function refreshStats() {
    const res = await api.get("/tasks/stats/overview");
    setStatsData(res.data);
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
        <div className="dashboard-header">
          <div>
            <h1>Team overview</h1>
            <p className="dashboard-subtitle">Track progress across every employee.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
            + Assign task
          </button>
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
                    {columns[key].length === 0 && (
                      <p className="empty-hint">Nothing here.</p>
                    )}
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
          employees={employees}
          onCreated={handleTaskCreated}
          onClose={() => setShowCreateForm(false)}
        />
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
