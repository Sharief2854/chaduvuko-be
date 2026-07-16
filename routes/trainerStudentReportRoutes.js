// routes/trainerStudentReportRoutes.js
const express = require("express");
const router = express.Router();
const {
    getAllStudents,
    getStudentReport,
    getStudentStatistics,
} = require("../controllers/trainerStudentReportController");
const isAdminOrTrainer = require("../middleware/isAdminOrTrainer");

// All routes protected by isTrainer
router.use(isAdminOrTrainer);

// Get all students with basic stats
router.get("/students", getAllStudents);

// Get student detailed report
router.get("/students/:studentId/report", getStudentReport);

// Get student statistics (dashboard overview)
router.get("/students/statistics", getStudentStatistics);

module.exports = router;