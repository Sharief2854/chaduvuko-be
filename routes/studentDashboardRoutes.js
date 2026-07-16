// routes/studentDashboardRoutes.js
const express = require("express");
const router = express.Router();
const { getStudentDashboard } = require("../controllers/studentDashboardController");
const isStudent = require("../middleware/isStudent");


router.get("/dashboard", isStudent, getStudentDashboard);

module.exports = router;