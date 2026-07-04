const express = require("express");
const router = express.Router();
const { listEmployees } = require("../controllers/userController");
const { authenticate, requireAdmin } = require("../middleware/auth");

router.get("/employees", authenticate, requireAdmin, listEmployees);

module.exports = router;
