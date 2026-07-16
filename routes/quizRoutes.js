const express = require("express");

const {
    createQuiz,
    getQuizzesByTopic,
    getQuizById,
    updateQuiz,
    deleteQuiz,
    bulkUploadQuizzes,
} = require("../controllers/quizController");

const router = express.Router();

router.post("/", createQuiz);

router.get("/topic/:topicId", getQuizzesByTopic);

router.get("/:id", getQuizById);

router.put("/:id", updateQuiz);

router.delete("/:id", deleteQuiz);



module.exports = router;