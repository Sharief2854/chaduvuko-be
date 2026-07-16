// routes/trainerDashboardRoutes.js
const express = require("express");
const router = express.Router();
const {
    getDashboardStatistics,
    getRecentStudents,
    getTopPerformers,
    getDashboardChartData,
} = require("../controllers/trainerDashboardController");
const isTrainer = require("../middleware/isTrainer");
const isAdminOrTrainer = require("../middleware/isAdminOrTrainer");

// All routes protected by isTrainer
router.use(isAdminOrTrainer);

// Dashboard statistics
router.get("/dashboard/statistics", getDashboardStatistics);

// Recent students
router.get("/dashboard/recent-students", getRecentStudents);

// Top performers
router.get("/dashboard/top-performers", getTopPerformers);

// Chart data
router.get("/dashboard/chart-data", getDashboardChartData);

module.exports = router;