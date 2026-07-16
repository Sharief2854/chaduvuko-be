// routes/trainerStandaloneQuizRoutes.js
const express = require("express");
const router = express.Router();
const {
    // Quiz CRUD
    createStandaloneQuiz,
    getTrainerStandaloneQuizzes,
    getTrainerQuizById,
    updateStandaloneQuiz,
    deleteStandaloneQuiz,
    toggleQuizPublish,

    // Question CRUD
    addQuizQuestion,
    bulkAddQuestions,
    updateQuestion,
    deleteQuestion,
    getQuizQuestions,

    // Access Code
    generateAccessCode,
    disableAccessCode,

    // Statistics
    getQuizStatistics,
    getQuestionById,
    getQuizAnalytics,
    getStudentQuizAttempts,
} = require("../controllers/trainerStandaloneQuizController");
const isTrainer = require("../middleware/isTrainer");

// ==================== QUIZ CRUD ====================
router.post("/quizzes", isTrainer, createStandaloneQuiz);
router.get("/quizzes", isTrainer, getTrainerStandaloneQuizzes);
router.get("/quizzes/:quizId", isTrainer, getTrainerQuizById);
router.put("/quizzes/:quizId", isTrainer, updateStandaloneQuiz);
router.delete("/quizzes/:quizId", isTrainer, deleteStandaloneQuiz);
router.put("/quizzes/:quizId/publish", isTrainer, toggleQuizPublish);

// ==================== QUESTION CRUD ====================
router.post("/quizzes/:quizId/questions", isTrainer, addQuizQuestion);
router.post("/quizzes/:quizId/questions/bulk", isTrainer, bulkAddQuestions);
router.get("/quizzes/:quizId/questions", isTrainer, getQuizQuestions);
router.get("/questions/:questionId", isTrainer, getQuestionById);
router.put("/questions/:questionId", isTrainer, updateQuestion);

router.delete("/questions/:questionId", isTrainer, deleteQuestion);

// ==================== ACCESS CODE ====================
router.post("/quizzes/:quizId/access-code", isTrainer, generateAccessCode);
router.delete("/quizzes/:quizId/access-code", isTrainer, disableAccessCode);

// ==================== STATISTICS ====================
router.get("/quizzes/:quizId/statistics", isTrainer, getQuizStatistics);

//==================== PUBLISH/UNPUBLISH ====================
// ✅ PUT /api/trainer/standalone/quizzes/:quizId/publish
router.put("/quizzes/:quizId/publish",isTrainer, toggleQuizPublish);

router.get("/quizzes/:quizId/analytics", isTrainer, getQuizAnalytics);
router.get("/quizzes/:quizId/students/:studentId", isTrainer, getStudentQuizAttempts);



module.exports = router;