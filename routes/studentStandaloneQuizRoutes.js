// routes/studentStandaloneQuizRoutes.js
const express = require("express");
const router = express.Router();
const {
    getStudentStandaloneQuizzes,
    getStudentStandaloneQuizById,
    verifyAccessCode,
    submitStandaloneQuiz,
    getQuizAttempts,
} = require("../controllers/studentStandaloneQuizController");
const isStudent = require("../middleware/isStudent");

// Get all published standalone quizzes for students
router.get("/quizzes", isStudent, getStudentStandaloneQuizzes);
router.get("/quizzes/:quizId", isStudent, getStudentStandaloneQuizById);
router.post("/access/verify", isStudent, verifyAccessCode);
// Submit quiz
router.post("/quizzes/:quizId/submit", isStudent, submitStandaloneQuiz);

router.get("/quizzes/:quizId/attempts", isStudent, getQuizAttempts);


module.exports = router;