const express = require("express");

const {
    createQuestion,
    getQuestionsByQuiz,
    getQuestionById,
    updateQuestion,
    deleteQuestion,
    bulkUploadQuestions,
} = require("../controllers/questionController");

const router = express.Router();

router.post("/", createQuestion);

router.get(
    "/quiz/:quizId",
    getQuestionsByQuiz
);

router.get(
    "/:id",
    getQuestionById
);

router.put(
    "/:id",
    updateQuestion
);

router.delete(
    "/:id",
    deleteQuestion
);

router.post("/bulk/:quizId", bulkUploadQuestions);

module.exports = router;