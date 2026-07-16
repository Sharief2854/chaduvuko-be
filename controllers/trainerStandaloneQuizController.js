// controllers/trainerStandaloneQuizController.js
const StandaloneQuiz = require("../models/StandaloneQuiz");
const StandaloneQuizQuestion = require("../models/StandaloneQuizQuestion");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const User = require("../models/User");

// ==================== QUIZ CRUD OPERATIONS ====================


/**
 * Create a standalone quiz (No access code by default)
 * POST /api/trainer/standalone/quizzes
 */
const createStandaloneQuiz = async (req, res) => {
    try {
        const {
            title,
            description,
            passingMarks,
            totalMarks,
            timeLimit,
            maxAttempts,
            category,
            tags,
            difficulty,
            image,
            batches,
        } = req.body;

        if (!title) {
            return res.status(400).json({
                success: false,
                message: "Title is required",
            });
        }

        let batchesArray = [];
        if (batches) {
            try {
                batchesArray = typeof batches === 'string' ? JSON.parse(batches) : batches;
            } catch (e) {
                if (typeof batches === 'string') {
                    batchesArray = batches.split(',').map(b => b.trim()).filter(Boolean);
                }
            }
        }

        const quiz = await StandaloneQuiz.create({
            title,
            description: description || "",
            passingMarks: passingMarks || 50,
            totalMarks: totalMarks || 100,
            timeLimit: timeLimit || 0,
            maxAttempts: maxAttempts || 3,
            createdBy: req.user.id,
            category: category || "",
            tags: tags || [],
            difficulty: difficulty || "intermediate",
            image: image || "",
            isPublished: false,
            isCodeRequired: false,
            batches: batchesArray,
        });

        return res.status(201).json({
            success: true,
            message: "Quiz created successfully. Add questions and publish to make it available.",
            data: quiz,
        });

    } catch (error) {
        console.error("Create standalone quiz error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to create quiz",
        });
    }
};

/**
 * Get all standalone quizzes (Trainer view)
 * GET /api/trainer/standalone/quizzes
 */
const getTrainerStandaloneQuizzes = async (req, res) => {
    try {
        const { page = 1, limit = 10, search = "" } = req.query;

        const query = { createdBy: req.user.id };

        if (search) {
            query.$or = [
                { title: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const quizzes = await StandaloneQuiz.find(query)
            .populate("batches", "name code")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const totalQuizzes = await StandaloneQuiz.countDocuments(query);

        // Get question count and attempt count for each quiz
        const quizzesWithStats = await Promise.all(
            quizzes.map(async (quiz) => {
                const questionCount = await StandaloneQuizQuestion.countDocuments({
                    quiz: quiz._id,
                });
                const attemptCount = await StandaloneQuizAttempt.countDocuments({
                    quiz: quiz._id,
                });
                return {
                    ...quiz.toObject(),
                    questionCount,
                    attemptCount,
                };
            })
        );

        return res.status(200).json({
            success: true,
            data: {
                quizzes: quizzesWithStats,
                totalQuizzes,
                totalPages: Math.ceil(totalQuizzes / parseInt(limit)),
                currentPage: parseInt(page),
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get standalone quiz by ID (Trainer)
 * GET /api/trainer/standalone/quizzes/:quizId
 */
const getTrainerQuizById = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        }).populate("batches", "name code");

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        const questions = await StandaloneQuizQuestion.find({
            quiz: quizId,
        }).sort({ order: 1 });

        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
        })
            .populate("student", "name email")
            .sort({ createdAt: -1 });

        const attemptCount = attempts.length;

        // Calculate average score
        let averageScore = 0;
        if (attemptCount > 0) {
            const totalScore = attempts.reduce((sum, a) => sum + a.percentage, 0);
            averageScore = Math.round(totalScore / attemptCount);
        }

        return res.status(200).json({
            success: true,
            data: {
                quiz,
                questions,
                totalQuestions: questions.length,
                attempts: attempts,
                attemptCount,
                averageScore,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Update standalone quiz (Trainer)
 * PUT /api/trainer/standalone/quizzes/:quizId
 */
const updateStandaloneQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        const updates = req.body;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Prevent updating certain fields after publication
        if (quiz.isPublished) {
            const restrictedFields = ['title', 'passingMarks', 'totalMarks', 'timeLimit', 'difficulty'];
            const hasRestrictedUpdate = restrictedFields.some(field => updates[field] !== undefined);

            if (hasRestrictedUpdate) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot update title, passing marks, total marks, time limit, or difficulty after quiz is published",
                });
            }
        }

        // Handle access code update
        if (updates.isCodeRequired !== undefined) {
            quiz.isCodeRequired = updates.isCodeRequired;
            if (!updates.isCodeRequired) {
                quiz.accessCode = null;
            } else if (updates.accessCode) {
                quiz.accessCode = updates.accessCode;
            }
        } else if (updates.accessCode !== undefined) {
            quiz.accessCode = updates.accessCode;
        }

        // Update other fields
        const allowedFields = ['description', 'maxAttempts', 'category', 'tags', 'image', 'batches'];
        allowedFields.forEach(field => {
            if (updates[field] !== undefined) {
                if (field === 'batches') {
                    let batchesArray = [];
                    if (updates.batches) {
                        try {
                            batchesArray = typeof updates.batches === 'string' ? JSON.parse(updates.batches) : updates.batches;
                        } catch (e) {
                            if (typeof updates.batches === 'string') {
                                batchesArray = updates.batches.split(',').map(b => b.trim()).filter(Boolean);
                            }
                        }
                    }
                    quiz.batches = batchesArray;
                } else {
                    quiz[field] = updates[field];
                }
            }
        });

        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Quiz updated successfully",
            data: quiz,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Delete standalone quiz (Trainer)
 * DELETE /api/trainer/standalone/quizzes/:quizId
 */
const deleteStandaloneQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Delete all questions
        await StandaloneQuizQuestion.deleteMany({ quiz: quizId });

        // Delete all attempts
        await StandaloneQuizAttempt.deleteMany({ quiz: quizId });

        // Delete quiz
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

/**
 * Publish/Unpublish standalone quiz (Trainer)
 * PUT /api/trainer/standalone/quizzes/:quizId/publish
 */
const toggleQuizPublish = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { isPublished } = req.body;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Check if quiz has questions before publishing
        if (isPublished) {
            const questionCount = await StandaloneQuizQuestion.countDocuments({
                quiz: quizId,
            });

            if (questionCount === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot publish quiz without questions. Please add at least one question.",
                });
            }

            // Generate access code if code is required and not already set
            if (quiz.isCodeRequired && !quiz.accessCode) {
                const accessCode = await generateUniqueAccessCode();
                quiz.accessCode = accessCode;
            }
        } else {
            // When unpublishing, remove the access code
            quiz.accessCode = null;
            quiz.isCodeRequired = false;
        }

        quiz.isPublished = isPublished;
        if (isPublished) {
            quiz.publishedAt = new Date();
        } else {
            quiz.publishedAt = null;
        }

        await quiz.save();

        return res.status(200).json({
            success: true,
            message: isPublished ? "Quiz published successfully" : "Quiz unpublished successfully",
            data: {
                quiz,
                accessCode: quiz.accessCode || null,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// ==================== QUESTION CRUD OPERATIONS ====================

//  Add question to standalone quiz (Trainer)
//  POST /api/trainer/standalone/quizzes/:quizId/questions
 

const addQuizQuestion = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { question, options, correctAnswer, explanation, marks, order, image } = req.body;

        // Verify quiz ownership
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        if (quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Cannot add questions to a published quiz. Unpublish it first.",
            });
        }

        // Validate required fields
        if (!question || !options || !Array.isArray(options) || options.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Question and at least 2 options are required",
            });
        }

        if (correctAnswer === undefined || correctAnswer === null) {
            return res.status(400).json({
                success: false,
                message: "Correct answer is required",
            });
        }

        const newQuestion = await StandaloneQuizQuestion.create({
            quiz: quizId,
            question,
            options,
            correctAnswer,
            explanation: explanation || "",
            marks: marks || 1,
            order: order || 1,
            image: image || "",
        });

        // Update total marks in quiz
        const questions = await StandaloneQuizQuestion.find({ quiz: quizId });
        const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
        quiz.totalMarks = totalMarks;
        await quiz.save();

        return res.status(201).json({
            success: true,
            message: "Question added successfully",
            data: newQuestion,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Bulk add questions to standalone quiz (Trainer)
 * POST /api/trainer/standalone/quizzes/:quizId/questions/bulk
 */
const bulkAddQuestions = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { questions } = req.body;

        if (!questions || !Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide an array of questions",
            });
        }

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        if (quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Cannot add questions to a published quiz. Unpublish it first.",
            });
        }

        // Process each question
        const questionsToInsert = [];
        const errors = [];

        for (let i = 0; i < questions.length; i++) {
            const q = questions[i];
            const rowNumber = i + 2;

            if (!q.question || !q.options || !Array.isArray(q.options) || q.options.length < 2) {
                errors.push({
                    row: rowNumber,
                    question: q.question || "N/A",
                    error: "Question and at least 2 options are required",
                });
                continue;
            }

            if (q.correctAnswer === undefined || q.correctAnswer === null) {
                errors.push({
                    row: rowNumber,
                    question: q.question || "N/A",
                    error: "Correct answer is required",
                });
                continue;
            }

            questionsToInsert.push({
                quiz: quizId,
                question: q.question,
                options: q.options,
                correctAnswer: q.correctAnswer,
                explanation: q.explanation || "",
                marks: q.marks || 1,
                order: q.order || i + 1,
                image: q.image || "",
            });
        }

        if (questionsToInsert.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid questions to add",
                errors,
            });
        }

        const insertedQuestions = await StandaloneQuizQuestion.insertMany(questionsToInsert);

        // Update total marks
        const allQuestions = await StandaloneQuizQuestion.find({ quiz: quizId });
        const totalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
        quiz.totalMarks = totalMarks;
        await quiz.save();

        return res.status(201).json({
            success: true,
            message: `${insertedQuestions.length} questions added successfully`,
            data: {
                insertedCount: insertedQuestions.length,
                errors,
                questions: insertedQuestions,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Update question (Trainer)
 * PUT /api/trainer/standalone/questions/:questionId
 */
// controllers/trainerStandaloneQuizController.js

/**
 * Get single question by ID (Trainer)
 * GET /api/trainer/standalone/questions/:questionId
 */
const getQuestionById = async (req, res) => {
    try {
        const { questionId } = req.params;

        // Find the question
        const question = await StandaloneQuizQuestion.findById(questionId);
        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found",
            });
        }

        // Verify quiz ownership
        const quiz = await StandaloneQuiz.findOne({
            _id: question.quiz,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this question",
            });
        }

        return res.status(200).json({
            success: true,
            data: question,
        });

    } catch (error) {
        console.error("Get question by ID error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch question",
        });
    }
};

const updateQuestion = async (req, res) => {
    try {
        const { questionId } = req.params;
        const updates = req.body;

        const question = await StandaloneQuizQuestion.findById(questionId);
        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found",
            });
        }

        // Verify quiz ownership
        const quiz = await StandaloneQuiz.findOne({
            _id: question.quiz,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to update this question",
            });
        }

        if (quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Cannot update questions in a published quiz. Unpublish it first.",
            });
        }

        Object.assign(question, updates);
        await question.save();

        // Update total marks
        const allQuestions = await StandaloneQuizQuestion.find({ quiz: quiz._id });
        const totalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
        quiz.totalMarks = totalMarks;
        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Question updated successfully",
            data: question,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Delete question (Trainer)
 * DELETE /api/trainer/standalone/questions/:questionId
 */
const deleteQuestion = async (req, res) => {
    try {
        const { questionId } = req.params;

        const question = await StandaloneQuizQuestion.findById(questionId);
        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found",
            });
        }

        const quiz = await StandaloneQuiz.findOne({
            _id: question.quiz,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to delete this question",
            });
        }

        if (quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete questions from a published quiz. Unpublish it first.",
            });
        }

        await question.deleteOne();

        // Update total marks
        const allQuestions = await StandaloneQuizQuestion.find({ quiz: quiz._id });
        const totalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
        quiz.totalMarks = totalMarks;
        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Question deleted successfully",
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get all questions for a quiz (Trainer)
 * GET /api/trainer/standalone/quizzes/:quizId/questions
 */
const getQuizQuestions = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        const questions = await StandaloneQuizQuestion.find({
            quiz: quizId,
        }).sort({ order: 1 });

        return res.status(200).json({
            success: true,
            data: {
                questions,
                totalQuestions: questions.length,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// ==================== ACCESS CODE OPERATIONS ====================

/**
 * Generate access code for standalone quiz (Trainer)
 * POST /api/trainer/standalone/quizzes/:quizId/access-code
 */
const generateAccessCode = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Check if quiz is published
        if (!quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Quiz must be published before generating access code",
            });
        }

        // Check if access code already exists
        if (quiz.accessCode) {
            return res.status(400).json({
                success: false,
                message: "Access code already exists",
                data: { accessCode: quiz.accessCode },
            });
        }

        // Generate unique code
        const accessCode = await generateUniqueAccessCode();

        quiz.accessCode = accessCode;
        quiz.isCodeRequired = true;
        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Access code generated successfully",
            data: {
                accessCode: accessCode,
                quizId: quiz._id,
                quizTitle: quiz.title,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Disable access code for standalone quiz (Trainer)
 * DELETE /api/trainer/standalone/quizzes/:quizId/access-code
 */
const disableAccessCode = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        quiz.accessCode = null;
        quiz.isCodeRequired = false;
        await quiz.save();

        return res.status(200).json({
            success: true,
            message: "Access code disabled successfully",
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get quiz attempt statistics (Trainer)
 * GET /api/trainer/standalone/quizzes/:quizId/statistics
 */
const getQuizStatistics = async (req, res) => {
    try {
        const { quizId } = req.params;

        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
        });

        const totalAttempts = attempts.length;

        // Calculate statistics
        let totalScore = 0;
        let passedCount = 0;
        let failedCount = 0;
        let highestScore = 0;
        let lowestScore = 100;

        attempts.forEach(attempt => {
            totalScore += attempt.percentage;
            if (attempt.passed) passedCount++;
            else failedCount++;
            if (attempt.percentage > highestScore) highestScore = attempt.percentage;
            if (attempt.percentage < lowestScore) lowestScore = attempt.percentage;
        });

        const averageScore = totalAttempts > 0 ? Math.round(totalScore / totalAttempts) : 0;
        const passRate = totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 100) : 0;

        // Get unique students count
        const uniqueStudents = new Set(attempts.map(a => a.student.toString()));

        return res.status(200).json({
            success: true,
            data: {
                totalAttempts,
                uniqueStudents: uniqueStudents.size,
                averageScore,
                highestScore,
                lowestScore,
                passedCount,
                failedCount,
                passRate,
                passingMarks: quiz.passingMarks,
                totalMarks: quiz.totalMarks,
            },
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};



/**
 * Generate unique access code helper
 */
async function generateUniqueAccessCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
        code = '';
        for (let i = 0; i < 8; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        const existing = await StandaloneQuiz.findOne({ accessCode: code });
        if (!existing) {
            isUnique = true;
        }
        attempts++;
    }

    if (!isUnique) {
        throw new Error("Failed to generate unique access code");
    }

    return code;
}



// controllers/trainerStandaloneQuizController.js

/**
 * Get quiz analytics for trainer
 * GET /api/trainer/standalone/quizzes/:quizId/analytics
 */
const getQuizAnalytics = async (req, res) => {
    try {
        const { quizId } = req.params;

        // Verify quiz ownership
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Get all attempts for this quiz
        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
        })
            .populate({
                path: 'student',
                select: 'name email',
            })
            .populate({
                path: 'answers.question',
                model: 'StandaloneQuizQuestion',
                select: 'question options correctAnswer explanation',
            })
            .sort({ createdAt: -1 });

        // Get all students who attempted
        const studentIds = [...new Set(attempts.map(a => a.student?._id?.toString()))];
        const totalStudents = studentIds.length;

        // Calculate overall statistics
        const totalAttempts = attempts.length;
        const passedAttempts = attempts.filter(a => a.passed).length;
        const failedAttempts = totalAttempts - passedAttempts;
        const passRate = totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0;

        // Calculate average score
        const totalScore = attempts.reduce((sum, a) => sum + a.percentage, 0);
        const averageScore = totalAttempts > 0 ? Math.round(totalScore / totalAttempts) : 0;

        // Find highest and lowest scores
        const percentages = attempts.map(a => a.percentage);
        const highestScore = percentages.length > 0 ? Math.max(...percentages) : 0;
        const lowestScore = percentages.length > 0 ? Math.min(...percentages) : 0;

        // ✅ Student-wise analytics
        const studentAnalytics = {};
        attempts.forEach(attempt => {
            const studentId = attempt.student?._id?.toString();
            if (!studentId) return;

            if (!studentAnalytics[studentId]) {
                studentAnalytics[studentId] = {
                    student: {
                        _id: attempt.student._id,
                        name: attempt.student.name || 'Unknown',
                        email: attempt.student.email || 'Unknown',
                    },
                    attempts: [],
                    totalAttempts: 0,
                    passedAttempts: 0,
                    failedAttempts: 0,
                    bestScore: 0,
                    worstScore: 100,
                    averageScore: 0,
                    hasPassed: false,
                    bestAttempt: null,
                };
            }

            const student = studentAnalytics[studentId];
            student.attempts.push(attempt);
            student.totalAttempts++;

            if (attempt.passed) {
                student.passedAttempts++;
                student.hasPassed = true;
            } else {
                student.failedAttempts++;
            }

            if (attempt.percentage > student.bestScore) {
                student.bestScore = attempt.percentage;
                student.bestAttempt = attempt;
            }
            if (attempt.percentage < student.worstScore) {
                student.worstScore = attempt.percentage;
            }
        });

        // Calculate average score for each student
        Object.values(studentAnalytics).forEach(student => {
            const total = student.attempts.reduce((sum, a) => sum + a.percentage, 0);
            student.averageScore = student.totalAttempts > 0 ? Math.round(total / student.totalAttempts) : 0;

            student.attempts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        });

        // ✅ Prepare chart data for frontend
        const studentList = Object.values(studentAnalytics).sort((a, b) => b.totalAttempts - a.totalAttempts);

        // ✅ Score Distribution Data
        const scoreDistribution = [
            { range: "0-20%", count: 0 },
            { range: "21-40%", count: 0 },
            { range: "41-60%", count: 0 },
            { range: "61-80%", count: 0 },
            { range: "81-100%", count: 0 },
        ];

        studentList.forEach(student => {
            const score = student.bestScore;
            if (score <= 20) scoreDistribution[0].count++;
            else if (score <= 40) scoreDistribution[1].count++;
            else if (score <= 60) scoreDistribution[2].count++;
            else if (score <= 80) scoreDistribution[3].count++;
            else scoreDistribution[4].count++;
        });

        // ✅ Student Status Data
        const studentStatus = {
            passed: studentList.filter(s => s.hasPassed).length,
            failed: studentList.filter(s => !s.hasPassed).length,
        };

        // Prepare response
        const response = {
            quiz: {
                _id: quiz._id,
                title: quiz.title,
                description: quiz.description,
                passingMarks: quiz.passingMarks,
                totalMarks: quiz.totalMarks,
                maxAttempts: quiz.maxAttempts,
                isCodeRequired: quiz.isCodeRequired,
                difficulty: quiz.difficulty,
                category: quiz.category,
                totalAttempts: quiz.totalAttempts,
                averageScore: quiz.averageScore,
            },
            statistics: {
                totalStudents,
                totalAttempts,
                passedAttempts,
                failedAttempts,
                passRate,
                averageScore,
                highestScore,
                lowestScore,
            },
            // ✅ Chart Data
            chartData: {
                studentStatus: studentStatus,
                scoreDistribution: scoreDistribution,
            },
            students: studentList,
        };

        return res.status(200).json({
            success: true,
            data: response,
        });

    } catch (error) {
        console.error("Get quiz analytics error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch quiz analytics",
        });
    }
};

/**
 * Get student attempt details for a quiz
 * GET /api/trainer/standalone/quizzes/:quizId/students/:studentId
 */
const getStudentQuizAttempts = async (req, res) => {
    try {
        const { quizId, studentId } = req.params;
        // Verify quiz ownership
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            createdBy: req.user.id,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found or unauthorized",
            });
        }

        // Get student details
        const student = await User.findById(studentId).select('name email');
        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Get all attempts for this student on this quiz
        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
            student: studentId,
        })
            .populate({
                path: 'answers.question',
                model: 'StandaloneQuizQuestion',
                select: 'question options correctAnswer explanation marks',
            })
            .sort({ createdAt: -1 });

        if (attempts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No attempts found for this student",
            });
        }

        // Format attempts with full question details
        const formattedAttempts = attempts.map((attempt) => {
            const formattedAnswers = attempt.answers.map((answer) => {
                const question = answer.question;
                return {
                    questionId: question?._id || answer.question,
                    question: question?.question || "Question not found",
                    options: question?.options || [],
                    correctOption: question?.correctAnswer !== undefined ? question.correctAnswer : answer.correctOption,
                    selectedOption: answer.selectedOption,
                    isCorrect: answer.isCorrect,
                    marksAwarded: answer.marksAwarded || 0,
                    marks: question?.marks || 1,
                    explanation: question?.explanation || "",
                };
            });

            const correctCount = formattedAnswers.filter(a => a.isCorrect === true).length;
            const wrongCount = formattedAnswers.filter(a => a.isCorrect === false && a.selectedOption !== null && a.selectedOption !== undefined).length;
            const unattemptedCount = formattedAnswers.filter(a => a.selectedOption === null || a.selectedOption === undefined).length;

            return {
                _id: attempt._id,
                attemptNo: attempt.attemptNo,
                score: attempt.score,
                totalMarks: attempt.totalMarks,
                percentage: attempt.percentage,
                passed: attempt.passed,
                timeTaken: attempt.timeTaken,
                startedAt: attempt.startedAt,
                completedAt: attempt.completedAt,
                correctCount,
                wrongCount,
                unattemptedCount,
                totalQuestions: formattedAnswers.length,
                answers: formattedAnswers,
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                quiz: {
                    _id: quiz._id,
                    title: quiz.title,
                    passingMarks: quiz.passingMarks,
                    totalMarks: quiz.totalMarks,
                },
                student: {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                },
                attempts: formattedAttempts,
                totalAttempts: formattedAttempts.length,
                passedAttempts: formattedAttempts.filter(a => a.passed).length,
                bestScore: Math.max(...formattedAttempts.map(a => a.percentage), 0),
                averageScore: formattedAttempts.length > 0
                    ? Math.round(formattedAttempts.reduce((sum, a) => sum + a.percentage, 0) / formattedAttempts.length)
                    : 0,
            },
        });

    } catch (error) {
        console.error("Get student quiz attempts error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch student attempts",
        });
    }
};

// ==================== EXPORTS ====================

module.exports = {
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
    getQuestionById,

    // Access Code
    generateAccessCode,
    disableAccessCode,

    // Statistics
    getQuizStatistics,
    getQuizAnalytics,
    getStudentQuizAttempts

    
};