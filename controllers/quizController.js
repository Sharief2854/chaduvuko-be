const Quiz = require("../models/Quiz");
const Topic = require("../models/Topic");
const Course = require("../models/Course");

// =========================
// Create Quiz
// =========================
const createQuiz = async (req, res) => {
    try {
        const {
            topic,
            title,
            description,
            passingMarks,
            totalMarks,
            timeLimit,
            order,
            isMandatory,
        } = req.body;

        const topicData = await Topic.findById(topic);

        if (!topicData) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        const course = await Course.findOne({
            _id: topicData.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const quiz = await Quiz.create({
            topic,
            title,
            description,
            passingMarks,
            totalMarks,
            timeLimit,
            order,
            isMandatory,
        });

        return res.status(201).json({
            success: true,
            message: "Quiz created successfully",
            quiz,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// =========================
// Get Quizzes By Topic
// =========================
const getQuizzesByTopic = async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.topicId);

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const quizzes = await Quiz.find({
            topic: req.params.topicId,
        }).sort({ order: 1 });

        return res.status(200).json({
            success: true,
            quizzes,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// =========================
// Get Quiz By Id
// =========================
const getQuizById = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        const topic = await Topic.findById(quiz.topic);

        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        return res.status(200).json({
            success: true,
            quiz,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// =========================
// Update Quiz
// =========================
const updateQuiz = async (req, res) => {
    try {
        const {
            title,
            description,
            passingMarks,
            totalMarks,
            timeLimit,
            order,
            isMandatory,
            isPublished,
        } = req.body;

        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        const topic = await Topic.findById(quiz.topic);

        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        quiz.title = title;
        quiz.description = description;
        quiz.passingMarks = passingMarks;
        quiz.totalMarks = totalMarks;
        quiz.timeLimit = timeLimit;
        quiz.order = order;
        quiz.isMandatory = isMandatory;
        quiz.isPublished = isPublished;

        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Quiz updated successfully",
            quiz,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// =========================
// Delete Quiz
// =========================
const deleteQuiz = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        const topic = await Topic.findById(quiz.topic);

        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        await quiz.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Quiz deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};



module.exports = {
    createQuiz,
    getQuizzesByTopic,
    getQuizById,
    updateQuiz,
    deleteQuiz,
};