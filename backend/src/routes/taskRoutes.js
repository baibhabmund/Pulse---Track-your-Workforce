const express = require("express");
const router = express.Router();
const {
  createTask,
  listTasks,
  getTask,
  updateStatus,
  addComment,
  stats,
} = require("../controllers/taskController");
const { authenticate, requireAdmin } = require("../middleware/auth");

router.get("/stats/overview", authenticate, requireAdmin, stats);

router.post("/", authenticate, requireAdmin, createTask);
router.get("/", authenticate, listTasks);
router.get("/:id", authenticate, getTask);
router.patch("/:id/status", authenticate, updateStatus);
router.post("/:id/comments", authenticate, addComment);

module.exports = router;
