const pool = require("../config/db");

const TASK_SELECT = `
  SELECT
    t.id, t.title, t.description, t.priority, t.status, t.deadline,
    t.created_at, t.updated_at, t.project_id,
    t.assigned_to, t.assigned_by,
    au.name AS assignee_name, au.email AS assignee_email,
    bu.name AS assigner_name
  FROM tasks t
  LEFT JOIN users au ON au.id = t.assigned_to
  LEFT JOIN users bu ON bu.id = t.assigned_by
`;

// ---------- helpers ----------

async function getProjectOr404(projectId, res) {
  const result = await pool.query("SELECT * FROM projects WHERE id = $1", [projectId]);
  if (result.rows.length === 0) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return result.rows[0];
}

// True if the given user can view/act on this task: they're the assignee,
// or they're the admin who owns the task's project.
async function canAccessTask(task, user) {
  if (task.assigned_to === user.id) return true;
  if (user.role !== "admin") return false;
  const project = await pool.query("SELECT created_by FROM projects WHERE id = $1", [
    task.project_id,
  ]);
  return project.rows[0]?.created_by === user.id;
}

// ---------- controllers ----------

// POST /api/tasks  (admin only) — body: { project_id, title, description, priority, deadline, assigned_to }
async function createTask(req, res) {
  try {
    const { title, description, priority, deadline, assigned_to, project_id } = req.body;

    if (!title || !assigned_to || !project_id) {
      return res.status(400).json({ message: "Project, title and assignee are required" });
    }

    const project = await getProjectOr404(project_id, res);
    if (!project) return;

    if (project.created_by !== req.user.id) {
      return res.status(403).json({ message: "Only the project owner can assign tasks in this project" });
    }

    const assignee = await pool.query(
      `SELECT u.id FROM users u
       JOIN project_members pm ON pm.user_id = u.id
       WHERE u.id = $1 AND u.role = 'employee' AND pm.project_id = $2`,
      [assigned_to, project_id]
    );
    if (assignee.rows.length === 0) {
      return res.status(400).json({ message: "Assignee must be a member of this project" });
    }

    const result = await pool.query(
      `INSERT INTO tasks (title, description, priority, deadline, assigned_to, assigned_by, project_id)
       VALUES ($1, $2, COALESCE($3, 'medium'), $4, $5, $6, $7)
       RETURNING id`,
      [title, description || null, priority, deadline || null, assigned_to, req.user.id, project_id]
    );

    const taskId = result.rows[0].id;
    const full = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [taskId]);

    res.status(201).json({ task: full.rows[0] });
  } catch (err) {
    console.error("Create task error:", err);
    res.status(500).json({ message: "Something went wrong creating the task" });
  }
}

// GET /api/tasks?project_id=&employee_id=
// Admin: all tasks in the project they own (optionally filter by employee).
// Employee: only their own tasks within a project they belong to.
async function listTasks(req, res) {
  try {
    const { project_id, employee_id } = req.query;
    if (!project_id) {
      return res.status(400).json({ message: "project_id is required" });
    }

    const project = await getProjectOr404(project_id, res);
    if (!project) return;

    const isOwner = project.created_by === req.user.id;
    let isMember = false;
    if (!isOwner) {
      const memberCheck = await pool.query(
        "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
        [project_id, req.user.id]
      );
      isMember = memberCheck.rows.length > 0;
    }

    if (!isOwner && !isMember) {
      return res.status(403).json({ message: "You don't have access to this project" });
    }

    let query = `${TASK_SELECT} WHERE t.project_id = $1`;
    const params = [project_id];

    if (req.user.role === "admin") {
      if (employee_id) {
        params.push(employee_id);
        query += ` AND t.assigned_to = $${params.length}`;
      }
    } else {
      params.push(req.user.id);
      query += ` AND t.assigned_to = $${params.length}`;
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
    if (!(await canAccessTask(task, req.user))) {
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

// PATCH /api/tasks/:id/status  (employee updates own task; admin project owner can too)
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
    if (!(await canAccessTask(task, req.user))) {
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
    if (!(await canAccessTask(task, req.user))) {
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

// GET /api/tasks/stats/overview?project_id=  (admin, must own the project)
async function stats(req, res) {
  try {
    const { project_id } = req.query;
    if (!project_id) {
      return res.status(400).json({ message: "project_id is required" });
    }

    const project = await getProjectOr404(project_id, res);
    if (!project) return;

    if (project.created_by !== req.user.id) {
      return res.status(403).json({ message: "You don't have access to this project" });
    }

    const perEmployee = await pool.query(
      `
      SELECT
        u.id AS employee_id,
        u.name AS employee_name,
        COUNT(t.id) FILTER (WHERE t.id IS NOT NULL) AS total,
        COUNT(t.id) FILTER (WHERE t.status = 'todo') AS todo,
        COUNT(t.id) FILTER (WHERE t.status = 'in_progress') AS in_progress,
        COUNT(t.id) FILTER (WHERE t.status = 'done') AS done,
        COUNT(t.id) FILTER (WHERE t.deadline < CURRENT_DATE AND t.status != 'done') AS overdue
      FROM project_members pm
      JOIN users u ON u.id = pm.user_id
      LEFT JOIN tasks t ON t.assigned_to = u.id AND t.project_id = pm.project_id
      WHERE pm.project_id = $1
      GROUP BY u.id, u.name
      ORDER BY u.name ASC
      `,
      [project_id]
    );

    const overall = await pool.query(
      `
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'todo') AS todo,
        COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress,
        COUNT(*) FILTER (WHERE status = 'done') AS done,
        COUNT(*) FILTER (WHERE deadline < CURRENT_DATE AND status != 'done') AS overdue
      FROM tasks
      WHERE project_id = $1
      `,
      [project_id]
    );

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
