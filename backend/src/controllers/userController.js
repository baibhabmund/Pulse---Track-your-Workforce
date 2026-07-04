const pool = require("../config/db");

// GET /api/users/employees  (admin only)
async function listEmployees(req, res) {
  try {
    const result = await pool.query(
      `SELECT id, name, email, created_at
       FROM users
       WHERE role = 'employee'
       ORDER BY name ASC`
    );
    res.json({ employees: result.rows });
  } catch (err) {
    console.error("List employees error:", err);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = { listEmployees };
