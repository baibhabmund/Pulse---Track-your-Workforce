import React, { useEffect, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { PRIORITY_LABEL, STATUS_LABEL, formatDate } from "./TaskCard.jsx";

export default function TaskModal({ taskId, onClose, onTaskUpdated }) {
  const { user } = useAuth();
  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadTask();
  }, [taskId]);

  async function loadTask() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/tasks/${taskId}`);
      setTask(res.data.task);
      setComments(res.data.comments);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this task");
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(newStatus) {
    try {
      const res = await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      setTask(res.data.task);
      onTaskUpdated?.(res.data.task);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update status");
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/tasks/${taskId}/comments`, { comment: commentText });
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not add comment");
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

        {loading && <p className="modal-loading">Loading task…</p>}
        {error && <p className="form-error">{error}</p>}

        {task && !loading && (
          <>
            <div className="modal-header">
              <span className={`badge badge-priority-${task.priority}`}>
                {PRIORITY_LABEL[task.priority]} priority
              </span>
              <h2>{task.title}</h2>
              <div className="modal-meta">
                <span>Deadline: {formatDate(task.deadline)}</span>
                {task.assignee_name && <span>Assigned to: {task.assignee_name}</span>}
                {task.assigner_name && <span>Created by: {task.assigner_name}</span>}
              </div>
            </div>

            {task.description && (
              <div className="modal-section">
                <h4>Description</h4>
                <p>{task.description}</p>
              </div>
            )}

            <div className="modal-section">
              <h4>Status</h4>
              <div className="status-buttons">
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <button
                    key={value}
                    className={`status-btn ${task.status === value ? "status-btn-active" : ""}`}
                    onClick={() => handleStatusChange(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-section">
              <h4>Comments</h4>
              <div className="comment-list">
                {comments.length === 0 && <p className="empty-hint">No comments yet.</p>}
                {comments.map((c) => (
                  <div key={c.id} className="comment">
                    <div className="comment-head">
                      <span className="comment-author">{c.author_name}</span>
                      <span className="comment-role">{c.author_role}</span>
                      <span className="comment-time">
                        {new Date(c.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="comment-body">{c.comment}</p>
                  </div>
                ))}
              </div>

              <form className="comment-form" onSubmit={handleAddComment}>
                <textarea
                  placeholder="Add a comment…"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={3}
                />
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  {submitting ? "Posting…" : "Post comment"}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
