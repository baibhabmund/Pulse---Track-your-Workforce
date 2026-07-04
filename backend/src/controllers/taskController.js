const pool = require("../config/db");

const TASK_SELECT = `
  SELECT
    t.id, t.title, t.description, t.priority, t.status, t.deadline,
    t.created_at, t.updated_at,
    t.assigned_to, t.assigned_by,
    au.name AS assignee_name, au.email AS assignee_email,
    bu.name AS assigner_name
  FROM tasks t
  LEFT JOIN users au ON au.id = t.assigned_to
  LEFT JOIN users bu ON bu.id = t.assigned_by
`;

// POST /api/tasks  (admin only)
async function createTask(req, res) {
  try {
    const { title, description, priority, deadline, assigned_to } = req.body;

    if (!title || !assigned_to) {
      return res.status(400).json({ message: "Title and assignee are required" });
    }

    const assignee = await pool.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'employee'",
      [assigned_to]
    );
    if (assignee.rows.length === 0) {
      return res.status(400).json({ message: "Assignee must be a valid employee" });
    }

    const result = await pool.query(
      `INSERT INTO tasks (title, description, priority, deadline, assigned_to, assigned_by)
       VALUES ($1, $2, COALESCE($3, 'medium'), $4, $5, $6)
       RETURNING id`,
      [title, description || null, priority, deadline || null, assigned_to, req.user.id]
    );

    const taskId = result.rows[0].id;
    const full = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [taskId]);

    res.status(201).json({ task: full.rows[0] });
  } catch (err) {
    console.error("Create task error:", err);
    res.status(500).json({ message: "Something went wrong creating the task" });
  }
}

// GET /api/tasks
// Admin: all tasks (optionally filter by employee). Employee: only their own tasks.
async function listTasks(req, res) {
  try {
    let query = TASK_SELECT;
    const params = [];

    if (req.user.role === "admin") {
      if (req.query.employee_id) {
        params.push(req.query.employee_id);
        query += ` WHERE t.assigned_to = $${params.length}`;
      }
    } else {
      params.push(req.user.id);
      query += ` WHERE t.assigned_to = $${params.length}`;
    }

    query += " ORDER BY t.created_at DESC";

    const result = await pool.query(query, params);
    res.json({ tasks: result.rows });
  } catch (err) {
    console.error("List tasks error:", err);
    res.status(500).json({ message: "Something went wrong fetching tasks" });
  }
}

// GET /api/tasks/:id
async function getTask(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    const task = result.rows[0];

    if (req.user.role !== "admin" && task.assigned_to !== req.user.id) {
      return res.status(403).json({ message: "You cannot view this task" });
    }

    const comments = await pool.query(
      `SELECT c.id, c.comment, c.created_at, c.user_id, u.name AS author_name, u.role AS author_role
       FROM task_comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.task_id = $1
       ORDER BY c.created_at ASC`,
      [id]
    );

    res.json({ task, comments: comments.rows });
  } catch (err) {
    console.error("Get task error:", err);
    res.status(500).json({ message: "Something went wrong fetching the task" });
  }
}

// PATCH /api/tasks/:id/status  (employee updates own task; admin can too)
async function updateStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ["todo", "in_progress", "done"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const existing = await pool.query("SELECT * FROM tasks WHERE id = $1", [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    const task = existing.rows[0];
    if (req.user.role !== "admin" && task.assigned_to !== req.user.id) {
      return res.status(403).json({ message: "You cannot update this task" });
    }

    await pool.query(
      "UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2",
      [status, id]
    );

    const full = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
    res.json({ task: full.rows[0] });
  } catch (err) {
    console.error("Update status error:", err);
    res.status(500).json({ message: "Something went wrong updating the task" });
  }
}

// POST /api/tasks/:id/comments
async function addComment(req, res) {
  try {
    const { id } = req.params;
    const { comment } = req.body;

    if (!comment || !comment.trim()) {
      return res.status(400).json({ message: "Comment cannot be empty" });
    }

    const existing = await pool.query("SELECT * FROM tasks WHERE id = $1", [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    const task = existing.rows[0];
    if (req.user.role !== "admin" && task.assigned_to !== req.user.id) {
      return res.status(403).json({ message: "You cannot comment on this task" });
    }

    const result = await pool.query(
      `INSERT INTO task_comments (task_id, user_id, comment)
       VALUES ($1, $2, $3)
       RETURNING id, comment, created_at, user_id`,
      [id, req.user.id, comment.trim()]
    );

    res.status(201).json({
      comment: {
        ...result.rows[0],
        author_name: req.user.name,
        author_role: req.user.role,
      },
    });
  } catch (err) {
    console.error("Add comment error:", err);
    res.status(500).json({ message: "Something went wrong adding the comment" });
  }
}

// GET /api/tasks/stats/overview  (admin only)
async function stats(req, res) {
  try {
    const perEmployee = await pool.query(`
      SELECT
        u.id AS employee_id,
        u.name AS employee_name,
        COUNT(t.id) FILTER (WHERE t.id IS NOT NULL) AS total,
        COUNT(t.id) FILTER (WHERE t.status = 'todo') AS todo,
        COUNT(t.id) FILTER (WHERE t.status = 'in_progress') AS in_progress,
        COUNT(t.id) FILTER (WHERE t.status = 'done') AS done,
        COUNT(t.id) FILTER (WHERE t.deadline < CURRENT_DATE AND t.status != 'done') AS overdue
      FROM users u
      LEFT JOIN tasks t ON t.assigned_to = u.id
      WHERE u.role = 'employee'
      GROUP BY u.id, u.name
      ORDER BY u.name ASC
    `);

    const overall = await pool.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'todo') AS todo,
        COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress,
        COUNT(*) FILTER (WHERE status = 'done') AS done,
        COUNT(*) FILTER (WHERE deadline < CURRENT_DATE AND status != 'done') AS overdue
      FROM tasks
    `);

    res.json({ overall: overall.rows[0], perEmployee: perEmployee.rows });
  } catch (err) {
    console.error("Stats error:", err);
    res.status(500).json({ message: "Something went wrong fetching stats" });
  }
}

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateStatus,
  addComment,
  stats,
};
