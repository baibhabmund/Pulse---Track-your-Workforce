import React from "react";

export default function StatsPanel({ overall, perEmployee, onSelectEmployee, selectedEmployee }) {
  return (
    <div className="stats-panel">
      <div className="stats-overall">
        <div className="stat-tile">
          <span className="stat-value">{overall?.total ?? 0}</span>
          <span className="stat-label">Total tasks</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{overall?.todo ?? 0}</span>
          <span className="stat-label">To do</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{overall?.in_progress ?? 0}</span>
          <span className="stat-label">In process</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{overall?.done ?? 0}</span>
          <span className="stat-label">Done</span>
        </div>
        <div className="stat-tile stat-tile-warning">
          <span className="stat-value">{overall?.overdue ?? 0}</span>
          <span className="stat-label">Overdue</span>
        </div>
      </div>

      <div className="employee-table">
        <div className="employee-table-header">
          <span>Employee</span>
          <span>Total</span>
          <span>To do</span>
          <span>In process</span>
          <span>Done</span>
          <span>Overdue</span>
        </div>
        <button
          className={`employee-row employee-row-all ${!selectedEmployee ? "employee-row-active" : ""}`}
          onClick={() => onSelectEmployee(null)}
        >
          <span>All employees</span>
          <span>{overall?.total ?? 0}</span>
          <span>{overall?.todo ?? 0}</span>
          <span>{overall?.in_progress ?? 0}</span>
          <span>{overall?.done ?? 0}</span>
          <span>{overall?.overdue ?? 0}</span>
        </button>
        {perEmployee.map((emp) => (
          <button
            key={emp.employee_id}
            className={`employee-row ${
              selectedEmployee === String(emp.employee_id) ? "employee-row-active" : ""
            }`}
            onClick={() => onSelectEmployee(String(emp.employee_id))}
          >
            <span>{emp.employee_name}</span>
            <span>{emp.total}</span>
            <span>{emp.todo}</span>
            <span>{emp.in_progress}</span>
            <span>{emp.done}</span>
            <span>{emp.overdue}</span>
          </button>
        ))}
        {perEmployee.length === 0 && (
          <p className="empty-hint">No employees registered yet.</p>
        )}
      </div>
    </div>
  );
}
