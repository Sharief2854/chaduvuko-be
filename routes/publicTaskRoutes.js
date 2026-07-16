const express = require("express");
const router = express.Router();
const { getPublicApprovedSubmissions } = require("../controllers/taskController");

// Public endpoint to fetch approved tasks for showcase (no authentication required)
router.get("/showcase", getPublicApprovedSubmissions);

module.exports = router;
