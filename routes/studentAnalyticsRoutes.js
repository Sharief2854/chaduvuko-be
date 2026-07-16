// routes/studentAnalyticsRoutes.js
const express = require("express");
const router = express.Router();
const {
    getStudentAnalytics,
    getCourseProgress,
    getQuizPerformance,
} = require("../controllers/studentAnalyticsController");


// Get complete analytics dashboard
router.get("/", getStudentAnalytics);

// Get specific course progress
router.get("/course/:courseId", getCourseProgress);

// Get quiz performance analytics
router.get("/quiz-performance", getQuizPerformance);

module.exports = router;