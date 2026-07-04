const express = require("express");
const router = express.Router();
const {
  createProject,
  listProjects,
  getProject,
  listMembers,
  inviteMember,
  myInvites,
  respondInvite,
} = require("../controllers/projectController");
const { authenticate, requireAdmin } = require("../middleware/auth");

// NOTE: these two must be declared before "/:id" or Express will try to
// match "invites" as a project id.
router.get("/invites/mine", authenticate, myInvites);
router.post("/invites/:inviteId/respond", authenticate, respondInvite);

router.post("/", authenticate, requireAdmin, createProject);
router.get("/", authenticate, listProjects);
router.get("/:id", authenticate, getProject);
router.get("/:id/members", authenticate, listMembers);
router.post("/:id/invite", authenticate, requireAdmin, inviteMember);

module.exports = router;
