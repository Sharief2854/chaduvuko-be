const Question = require("../models/Question");
const Quiz = require("../models/Quiz");
const Topic = require("../models/Topic");
const Course = require("../models/Course");

// ===============================
// Create Question
// ===============================
const createQuestion = async (req, res) => {
    try {
        const {
            quiz,
            question,
            options,
            correctAnswer,
            explanation,
            marks,
            order,
        } = req.body;

        const quizData = await Quiz.findById(quiz);

        if (!quizData) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        const topic = await Topic.findById(
            quizData.topic
        );

        const course =
            await Course.findOne({
                _id: topic.course,
                trainer: req.user.id,
            });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const newQuestion =
            await Question.create({
                quiz,
                question,
                options,
                correctAnswer,
                explanation,
                marks,
                order,
            });

        return res.status(201).json({
            success: true,
            message:
                "Question created successfully",
            question: newQuestion,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// ===============================
// Get Questions By Quiz
// ===============================
const getQuestionsByQuiz =
    async (req, res) => {
        try {
            const quiz =
                await Quiz.findById(
                    req.params.quizId
                );

            if (!quiz) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Quiz not found",
                });
            }

            const topic =
                await Topic.findById(
                    quiz.topic
                );

            const course =
                await Course.findOne({
                    _id: topic.course,
                    trainer:
                        req.user.id,
                });

            if (!course) {
                return res.status(403).json({
                    success: false,
                    message:
                        "Unauthorized",
                });
            }

            const questions =
                await Question.find({
                    quiz:
                        req.params.quizId,
                }).sort({
                    order: 1,
                });

            return res.status(200).json({
                success: true,
                questions,
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message:
                    error.message,
            });
        }
    };

// ===============================
// Get Question By Id
// ===============================
const getQuestionById =
    async (req, res) => {
        try {
            const question =
                await Question.findById(
                    req.params.id
                );

            if (!question) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Question not found",
                });
            }

            const quiz =
                await Quiz.findById(
                    question.quiz
                );

            const topic =
                await Topic.findById(
                    quiz.topic
                );

            const course =
                await Course.findOne({
                    _id: topic.course,
                    trainer:
                        req.user.id,
                });

            if (!course) {
                return res.status(403).json({
                    success: false,
                    message:
                        "Unauthorized",
                });
            }

            return res.status(200).json({
                success: true,
                question,
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message:
                    error.message,
            });
        }
    };

// ===============================
// Update Question
// ===============================
const updateQuestion =
    async (req, res) => {
        try {
            const {
                question,
                options,
                correctAnswer,
                explanation,
                marks,
                order,
            } = req.body;

            const questionData =
                await Question.findById(
                    req.params.id
                );

            if (!questionData) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Question not found",
                });
            }

            const quiz =
                await Quiz.findById(
                    questionData.quiz
                );

            const topic =
                await Topic.findById(
                    quiz.topic
                );

            const course =
                await Course.findOne({
                    _id: topic.course,
                    trainer:
                        req.user.id,
                });

            if (!course) {
                return res.status(403).json({
                    success: false,
                    message:
                        "Unauthorized",
                });
            }

            questionData.question =
                question;
            questionData.options =
                options;
            questionData.correctAnswer =
                correctAnswer;
            questionData.explanation =
                explanation;
            questionData.marks =
                marks;
            questionData.order =
                order;

            await questionData.save();

            return res.status(200).json({
                success: true,
                message:
                    "Question updated successfully",
                question:
                    questionData,
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message:
                    error.message,
            });
        }
    };

// ===============================
// Delete Question
// ===============================
const deleteQuestion =
    async (req, res) => {
        try {
            const question =
                await Question.findById(
                    req.params.id
                );

            if (!question) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Question not found",
                });
            }

            const quiz =
                await Quiz.findById(
                    question.quiz
                );

            const topic =
                await Topic.findById(
                    quiz.topic
                );

            const course =
                await Course.findOne({
                    _id: topic.course,
                    trainer:
                        req.user.id,
                });

            if (!course) {
                return res.status(403).json({
                    success: false,
                    message:
                        "Unauthorized",
                });
            }

            await question.deleteOne();

            return res.status(200).json({
                success: true,
                message:
                    "Question deleted successfully",
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message:
                    error.message,
            });
        }
    };

// controllers/questionController.js

/**
 * Bulk upload questions using insertMany
 */
const bulkUploadQuestions = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { questions } = req.body;

        // Validate input
        if (!questions || !Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide an array of questions",
            });
        }

        // Check if quiz exists
        const quiz = await Quiz.findById(quizId);
        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Get existing orders for this quiz
        const existingQuestions = await Question.find({ quiz: quizId }).select("order");
        const existingOrderSet = new Set(existingQuestions.map(q => q.order));

        // Validate and prepare data
        const questionsToInsert = [];
        const errors = [];
        const fileOrderSet = new Set();

        for (let i = 0; i < questions.length; i++) {
            const question = questions[i];
            const rowNumber = i + 2;

            // Validate required fields
            if (!question.question || !question.question.trim()) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "Question text is required",
                });
                continue;
            }

            if (!question.options || !Array.isArray(question.options) || question.options.length < 2) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "At least 2 options are required",
                });
                continue;
            }

            // Check if all options have values
            const hasEmptyOption = question.options.some(opt => !opt || !opt.trim());
            if (hasEmptyOption) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "All options must have values",
                });
                continue;
            }

            if (question.correctAnswer === undefined || question.correctAnswer === null) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "Correct answer is required",
                });
                continue;
            }

            const correctAnswer = Number(question.correctAnswer);
            const marks = Number(question.marks) || 1;
            const orderNum = Number(question.order) || 1;

            // Validate correct answer
            if (isNaN(correctAnswer) || correctAnswer < 0 || correctAnswer >= question.options.length) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: `Correct answer must be between 0 and ${question.options.length - 1}`,
                });
                continue;
            }

            if (isNaN(marks) || marks < 1) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "Marks must be at least 1",
                });
                continue;
            }

            if (isNaN(orderNum) || orderNum < 1) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: "Order must be a positive number",
                });
                continue;
            }

            // Check for duplicate orders within the file
            if (fileOrderSet.has(orderNum)) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: `Duplicate order number ${orderNum} within the file`,
                });
                continue;
            }

            // Check if order already exists in the database
            if (existingOrderSet.has(orderNum)) {
                errors.push({
                    row: rowNumber,
                    question: question.question || "N/A",
                    error: `Order ${orderNum} already exists in the quiz`,
                });
                continue;
            }

            fileOrderSet.add(orderNum);
            existingOrderSet.add(orderNum);

            // Prepare question data
            questionsToInsert.push({
                quiz: quizId,
                question: question.question.trim(),
                options: question.options.map(opt => opt.trim()),
                correctAnswer: correctAnswer,
                explanation: question.explanation ? question.explanation.trim() : "",
                marks: marks,
                order: orderNum,
                image: question.image || "",
            });
        }

        // If there are validation errors and no valid questions
        if (errors.length > 0 && questionsToInsert.length === 0) {
            return res.status(400).json({
                success: false,
                message: `Validation failed for ${errors.length} row(s). No valid questions to upload.`,
                data: {
                    total: questions.length,
                    insertedCount: 0,
                    errorCount: errors.length,
                    errors: errors,
                },
            });
        }

        // Insert valid questions
        let insertedQuestions = [];
        let insertErrors = [];

        if (questionsToInsert.length > 0) {
            try {
                insertedQuestions = await Question.insertMany(questionsToInsert, {
                    ordered: false,
                });
            } catch (insertError) {
                if (insertError.writeErrors) {
                    insertErrors = insertError.writeErrors.map(err => ({
                        row: err.index + 2,
                        question: questionsToInsert[err.index]?.question || "Unknown",
                        error: err.errmsg,
                    }));
                } else {
                    throw insertError;
                }
            }
        }

        // Get updated list
        const updatedQuestions = await Question.find({ quiz: quizId }).sort({ order: 1 });

        const response = {
            success: true,
            message: `Upload complete: ${insertedQuestions.length} questions inserted, ${errors.length + insertErrors.length} failed`,
            data: {
                total: questions.length,
                insertedCount: insertedQuestions.length,
                errorCount: errors.length + insertErrors.length,
                errors: [...errors, ...insertErrors],
                questions: updatedQuestions,
            },
        };

        if (errors.length > 0 || insertErrors.length > 0) {
            response.message = `Partial upload: ${insertedQuestions.length} questions inserted, ${errors.length + insertErrors.length} failed`;
        }

        return res.status(insertedQuestions.length > 0 ? 201 : 400).json(response);

    } catch (error) {
        console.error("Bulk upload error:", error);

        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "Duplicate order number detected. Please check your data.",
                error: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to upload questions",
        });
    }
};


module.exports = {
    createQuestion,
    getQuestionsByQuiz,
    getQuestionById,
    updateQuestion,
    deleteQuestion,
    bulkUploadQuestions
};
