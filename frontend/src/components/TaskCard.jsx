import React from "react";

const PRIORITY_LABEL = { low: "Low", medium: "Medium", high: "High" };
const STATUS_LABEL = { todo: "To do", in_progress: "In process", done: "Done" };

function formatDate(dateStr) {
  if (!dateStr) return "No deadline";
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function isOverdue(task) {
  if (!task.deadline || task.status === "done") return false;
  return new Date(task.deadline) < new Date(new Date().toDateString());
}

export default function TaskCard({ task, onOpen, showAssignee }) {
  return (
    <button className="task-card" onClick={() => onOpen(task)}>
      <div className="task-card-top">
        <span className={`badge badge-priority-${task.priority}`}>
          {PRIORITY_LABEL[task.priority]}
        </span>
        {isOverdue(task) && <span className="badge badge-overdue">Overdue</span>}
      </div>
      <h4 className="task-card-title">{task.title}</h4>
      {task.description && <p className="task-card-desc">{task.description}</p>}
      <div className="task-card-footer">
        <span className="task-card-deadline">{formatDate(task.deadline)}</span>
        {showAssignee && task.assignee_name && (
          <span className="task-card-assignee">{task.assignee_name}</span>
        )}
      </div>
    </button>
  );
}

export { STATUS_LABEL, PRIORITY_LABEL, formatDate, isOverdue };
