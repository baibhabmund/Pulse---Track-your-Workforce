const pool = require("../config/db");

// ---------- helpers ----------

async function getProjectOr404(projectId, res) {
  const result = await pool.query("SELECT * FROM projects WHERE id = $1", [projectId]);
  if (result.rows.length === 0) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return result.rows[0];
}

async function isMember(projectId, userId) {
  const result = await pool.query(
    "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
    [projectId, userId]
  );
  return result.rows.length > 0;
}

// ---------- controllers ----------

// POST /api/projects (admin only) — create a project
async function createProject(req, res) {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Project name is required" });
    }

    const result = await pool.query(
      `INSERT INTO projects (name, description, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_by, created_at`,
      [name.trim(), description || null, req.user.id]
    );

    res.status(201).json({ project: result.rows[0] });
  } catch (err) {
    console.error("Create project error:", err);
    res.status(500).json({ message: "Something went wrong creating the project" });
  }
}

// GET /api/projects
// Admin: projects they created. Employee: projects they've accepted membership in.
async function listProjects(req, res) {
  try {
    let result;

    if (req.user.role === "admin") {
      result = await pool.query(
        `SELECT p.*, COUNT(pm.id) AS member_count
         FROM projects p
         LEFT JOIN project_members pm ON pm.project_id = p.id
         WHERE p.created_by = $1
         GROUP BY p.id
         ORDER BY p.created_at DESC`,
        [req.user.id]
      );
    } else {
      result = await pool.query(
        `SELECT p.*, u.name AS owner_name
         FROM projects p
         JOIN project_members pm ON pm.project_id = p.id
         JOIN users u ON u.id = p.created_by
         WHERE pm.user_id = $1
         ORDER BY p.created_at DESC`,
        [req.user.id]
      );
    }

    res.json({ projects: result.rows });
  } catch (err) {
    console.error("List projects error:", err);
    res.status(500).json({ message: "Something went wrong fetching projects" });
  }
}

// GET /api/projects/:id — must be the owning admin or an accepted member
async function getProject(req, res) {
  try {
    const project = await getProjectOr404(req.params.id, res);
    if (!project) return;

    const isOwner = project.created_by === req.user.id;
    const memberOf = isOwner ? true : await isMember(project.id, req.user.id);

    if (!isOwner && !memberOf) {
      return res.status(403).json({ message: "You don't have access to this project" });
    }

    const members = await pool.query(
      `SELECT u.id, u.name, u.email, pm.joined_at
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = $1
       ORDER BY u.name ASC`,
      [project.id]
    );

    res.json({ project: { ...project, isOwner }, members: members.rows });
  } catch (err) {
    console.error("Get project error:", err);
    res.status(500).json({ message: "Something went wrong fetching the project" });
  }
}

// GET /api/projects/:id/members — accepted members only (used to populate the assignee dropdown)
async function listMembers(req, res) {
  try {
    const project = await getProjectOr404(req.params.id, res);
    if (!project) return;

    const isOwner = project.created_by === req.user.id;
    if (!isOwner && !(await isMember(project.id, req.user.id))) {
      return res.status(403).json({ message: "You don't have access to this project" });
    }

    const members = await pool.query(
      `SELECT u.id, u.name, u.email
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = $1
       ORDER BY u.name ASC`,
      [project.id]
    );

    res.json({ members: members.rows });
  } catch (err) {
    console.error("List members error:", err);
    res.status(500).json({ message: "Something went wrong fetching members" });
  }
}

// POST /api/projects/:id/invite (admin, must own the project) — { email }
async function inviteMember(req, res) {
  try {
    const project = await getProjectOr404(req.params.id, res);
    if (!project) return;

    if (project.created_by !== req.user.id) {
      return res.status(403).json({ message: "Only the project owner can invite members" });
    }

    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ message: "Email is required" });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const userResult = await pool.query(
      "SELECT id, name, email, role FROM users WHERE LOWER(email) = $1",
      [normalizedEmail]
    );
    const invitedUser = userResult.rows[0];

    if (!invitedUser) {
      return res.status(404).json({
        message: "No account found with that email. Ask them to register as an employee first.",
      });
    }
    if (invitedUser.role !== "employee") {
      return res.status(400).json({ message: "Only employee accounts can be invited to a project" });
    }

    const alreadyMember = await isMember(project.id, invitedUser.id);
    if (alreadyMember) {
      return res.status(409).json({ message: "This person is already a member of the project" });
    }

    const existingInvite = await pool.query(
      "SELECT * FROM project_invites WHERE project_id = $1 AND invited_email = $2",
      [project.id, normalizedEmail]
    );

    let invite;
    if (existingInvite.rows.length > 0) {
      const updated = await pool.query(
        `UPDATE project_invites
         SET status = 'pending', invited_user_id = $1, invited_by = $2, created_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [invitedUser.id, req.user.id, existingInvite.rows[0].id]
      );
      invite = updated.rows[0];
    } else {
      const created = await pool.query(
        `INSERT INTO project_invites (project_id, invited_email, invited_user_id, invited_by, status)
         VALUES ($1, $2, $3, $4, 'pending')
         RETURNING *`,
        [project.id, normalizedEmail, invitedUser.id, req.user.id]
      );
      invite = created.rows[0];
    }

    res.status(201).json({ invite });
  } catch (err) {
    console.error("Invite member error:", err);
    res.status(500).json({ message: "Something went wrong sending the invite" });
  }
}

// GET /api/projects/invites/mine (employee) — pending invites addressed to me
async function myInvites(req, res) {
  try {
    const result = await pool.query(
      `SELECT i.id, i.status, i.created_at,
              p.id AS project_id, p.name AS project_name, p.description AS project_description,
              u.name AS invited_by_name
       FROM project_invites i
       JOIN projects p ON p.id = i.project_id
       JOIN users u ON u.id = i.invited_by
       WHERE i.invited_user_id = $1 AND i.status = 'pending'
       ORDER BY i.created_at DESC`,
      [req.user.id]
    );

    res.json({ invites: result.rows });
  } catch (err) {
    console.error("My invites error:", err);
    res.status(500).json({ message: "Something went wrong fetching your invites" });
  }
}

// POST /api/projects/invites/:inviteId/respond — { action: 'accept' | 'decline' }
async function respondInvite(req, res) {
  try {
    const { inviteId } = req.params;
    const { action } = req.body;

    if (!["accept", "decline"].includes(action)) {
      return res.status(400).json({ message: "Action must be 'accept' or 'decline'" });
    }

    const inviteResult = await pool.query(
      "SELECT * FROM project_invites WHERE id = $1 AND invited_user_id = $2",
      [inviteId, req.user.id]
    );
    const invite = inviteResult.rows[0];

    if (!invite) {
      return res.status(404).json({ message: "Invite not found" });
    }
    if (invite.status !== "pending") {
      return res.status(400).json({ message: "This invite has already been responded to" });
    }

    if (action === "accept") {
      await pool.query(
        `INSERT INTO project_members (project_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT (project_id, user_id) DO NOTHING`,
        [invite.project_id, req.user.id]
      );
      await pool.query("UPDATE project_invites SET status = 'accepted' WHERE id = $1", [inviteId]);
    } else {
      await pool.query("UPDATE project_invites SET status = 'declined' WHERE id = $1", [inviteId]);
    }

    res.json({ message: `Invite ${action}ed` });
  } catch (err) {
    console.error("Respond invite error:", err);
    res.status(500).json({ message: "Something went wrong responding to the invite" });
  }
}

module.exports = {
  createProject,
  listProjects,
  getProject,
  listMembers,
  inviteMember,
  myInvites,
  respondInvite,
  isMember,
};