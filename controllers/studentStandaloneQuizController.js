// controllers/studentStandaloneQuizController.js

const StandaloneQuiz = require("../models/StandaloneQuiz");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const StandaloneQuizQuestion = require("../models/StandaloneQuizQuestion");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Helper to check batch access for a quiz
const checkBatchAccess = async (quiz, studentId) => {
    if (!quiz.batches || quiz.batches.length === 0) return true;
    const student = await User.findById(studentId);
    const studentBatch = student?.batch;
    if (!studentBatch) return false;
    return quiz.batches.some(b => b.toString() === studentBatch.toString());
};

/**
 * Get all published standalone quizzes for students
 * GET /api/student/standalone/quizzes
 */
const getStudentStandaloneQuizzes = async (req, res) => {
    try {
        const { page = 1, limit = 10, search = "", category = "", difficulty = "" } = req.query;

        const student = await User.findById(req.user.id);
        const studentBatch = student?.batch;

        // Build query
        const query = {
            isPublished: true,
            $and: [
                {
                    $or: [
                        { batches: { $size: 0 } },
                        { batches: { $exists: false } },
                        ...(studentBatch ? [{ batches: studentBatch }] : []),
                    ]
                }
            ]
        };

        if (search) {
            query.$and.push({
                $or: [
                    { title: { $regex: search, $options: "i" } },
                    { description: { $regex: search, $options: "i" } },
                ]
            });
        }

        if (category) {
            query.category = category;
        }

        if (difficulty) {
            query.difficulty = difficulty;
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Get quizzes
        const quizzes = await StandaloneQuiz.find(query)
            .select("-__v") // Exclude __v field
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const totalQuizzes = await StandaloneQuiz.countDocuments(query);

        // Get attempt info for each quiz
        const quizzesWithAttemptInfo = await Promise.all(
            quizzes.map(async (quiz) => {
                // Get question count for this quiz
                const questionCount = await StandaloneQuizQuestion.countDocuments({
                    quiz: quiz._id,
                });

                // Get student's attempts for this quiz
                const attempts = await StandaloneQuizAttempt.find({
                    quiz: quiz._id,
                    student: req.user.id,
                }).sort({ createdAt: -1 });

                const attemptsCount = attempts.length;
                const lastAttempt = attempts[0] || null;
                const hasPassed = attempts.some(a => a.passed === true);
                const canAttempt = attemptsCount < quiz.maxAttempts;

                return {
                    _id: quiz._id,
                    title: quiz.title,
                    description: quiz.description,
                    passingMarks: quiz.passingMarks,
                    totalMarks: quiz.totalMarks,
                    timeLimit: quiz.timeLimit,
                    maxAttempts: quiz.maxAttempts,
                    isCodeRequired: quiz.isCodeRequired,
                    category: quiz.category,
                    tags: quiz.tags,
                    difficulty: quiz.difficulty,
                    image: quiz.image,
                    createdAt: quiz.createdAt,
                    questionCount: questionCount,
                    attemptsCount: attemptsCount,
                    lastAttempt: lastAttempt,
                    hasPassed: hasPassed,
                    canAttempt: canAttempt,
                    remainingAttempts: quiz.maxAttempts - attemptsCount,
                };
            })
        );

        return res.status(200).json({
            success: true,
            data: {
                quizzes: quizzesWithAttemptInfo,
                totalQuizzes,
                totalPages: Math.ceil(totalQuizzes / parseInt(limit)),
                currentPage: parseInt(page),
                limit: parseInt(limit),
            },
        });

    } catch (error) {
        console.error("Get student standalone quizzes error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch quizzes",
        });
    }
};

// controllers/studentStandaloneQuizController.js

/**
 * Get a single standalone quiz by ID for students
 * GET /api/student/standalone/quizzes/:quizId
 */
const getStudentStandaloneQuizById = async (req, res) => {
    try {
        const { quizId } = req.params;
        // Find the quiz (must be published)
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            isPublished: true,
        });


        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Verify Batch Access
        const hasAccess = await checkBatchAccess(quiz, req.user.id);
        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this quiz (batch-restricted)",
            });
        }

        // Get questions (without correct answers)
        const questions = await StandaloneQuizQuestion.find({
            quiz: quizId,
        }).sort({ order: 1 });


        // Format questions for student view (hide correct answers)
        const formattedQuestions = questions.map((q) => ({
            _id: q._id,
            question: q.question,
            options: q.options,
            marks: q.marks,
            order: q.order,
            image: q.image || "",
        }));

        // Get student's attempts for this quiz
        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
            student: req.user.id,
        }).sort({ createdAt: -1 });

        const attemptsCount = attempts.length;
        const lastAttempt = attempts[0] || null;
        const hasPassed = attempts.some(a => a.passed === true);
        const canAttempt = attemptsCount < quiz.maxAttempts;

        // Get attempt history with details
        const attemptHistory = attempts.map((attempt) => ({
            _id: attempt._id,
            attemptNo: attempt.attemptNo,
            score: attempt.score,
            totalMarks: attempt.totalMarks,
            percentage: attempt.percentage,
            passed: attempt.passed,
            timeTaken: attempt.timeTaken,
            completedAt: attempt.completedAt,
        }));

        return res.status(200).json({
            success: true,
            data: {
                // Quiz details
                quiz: {
                    _id: quiz._id,
                    title: quiz.title,
                    description: quiz.description,
                    passingMarks: quiz.passingMarks,
                    totalMarks: quiz.totalMarks,
                    timeLimit: quiz.timeLimit,
                    maxAttempts: quiz.maxAttempts,
                    isCodeRequired: quiz.isCodeRequired,
                    category: quiz.category,
                    tags: quiz.tags,
                    difficulty: quiz.difficulty,
                    image: quiz.image,
                    createdAt: quiz.createdAt,
                },
                // Questions (without correct answers)
                questions: formattedQuestions,
                totalQuestions: formattedQuestions.length,
                // Attempt information
                attempts: {
                    count: attemptsCount,
                    remaining: quiz.maxAttempts - attemptsCount,
                    canAttempt: canAttempt,
                    hasPassed: hasPassed,
                    lastAttempt: lastAttempt,
                    history: attemptHistory,
                },
            },
        });

    } catch (error) {
        console.error("Get student standalone quiz by ID error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch quiz",
        });
    }
};

/**
 * Verify access code for standalone quiz (Student)
 * POST /api/student/standalone/access/verify
 */
const verifyAccessCode = async (req, res) => {
    try {
        const { accessCode, quizId } = req.body;

        if (!accessCode) {
            return res.status(400).json({
                success: false,
                message: "Access code is required",
            });
        }

        if (!quizId) {
            return res.status(400).json({
                success: false,
                message: "Quiz ID is required",
            });
        }

        if (!req.user || !req.user.id) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized. Please login.",
            });
        }

        const studentId = req.user.id;

        // Find the quiz with the access code
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            accessCode: accessCode.toUpperCase(),
            isPublished: true,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Invalid access code or quiz not found",
            });
        }

        // Verify Batch Access
        const hasAccess = await checkBatchAccess(quiz, studentId);
        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this quiz (batch-restricted)",
            });
        }

        if (!quiz.isCodeRequired) {
            return res.status(400).json({
                success: false,
                message: "This quiz does not require an access code",
            });
        }

        if (!quiz.isPublished) {
            return res.status(400).json({
                success: false,
                message: "This quiz is not published yet",
            });
        }

        // ✅ Check if student has already passed this quiz
        const hasPassed = await StandaloneQuizAttempt.findOne({
            quiz: quizId,
            student: studentId,
            passed: true,
        });

        if (hasPassed) {
            return res.status(403).json({
                success: false,
                message: "You have already passed this quiz",
                data: {
                    passed: true,
                    attemptNo: hasPassed.attemptNo,
                    score: hasPassed.score,
                    percentage: hasPassed.percentage,
                },
            });
        }

        // Check attempts
        const attemptsCount = await StandaloneQuizAttempt.countDocuments({
            quiz: quizId,
            student: studentId,
        });

        if (attemptsCount >= quiz.maxAttempts) {
            return res.status(403).json({
                success: false,
                message: `You have reached the maximum attempts (${quiz.maxAttempts}) for this quiz`,
                data: {
                    maxAttempts: quiz.maxAttempts,
                    attemptsCount: attemptsCount,
                },
            });
        }

        // Generate access token
        const accessToken = jwt.sign(
            {
                quizId: quiz._id,
                studentId: studentId,
                type: "standalone-quiz-access",
            },
            process.env.JWT_ACCESS_SECRET,
            { expiresIn: "2h" }
        );

        return res.status(200).json({
            success: true,
            message: "Access granted successfully",
            data: {
                quizId: quiz._id,
                quizTitle: quiz.title,
                accessToken: accessToken,
                timeLimit: quiz.timeLimit,
                totalMarks: quiz.totalMarks,
                passingMarks: quiz.passingMarks,
                maxAttempts: quiz.maxAttempts,
                remainingAttempts: quiz.maxAttempts - attemptsCount,
                difficulty: quiz.difficulty,
                category: quiz.category,
            },
        });

    } catch (error) {
        console.error("Verify access code error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to verify access code",
        });
    }
};

/**
 * Generate quiz access token
 */
function generateQuizAccessToken(quizId, studentId) {
    return jwt.sign(
        {
            quizId,
            studentId,
            type: "standalone-quiz-access",
        },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: "2h" }
    );
}

/**
 * Record quiz access attempt (Optional - for tracking)
 */
// async function recordQuizAccess(quizId, studentId, accessCode) {
//     try {
//         // You can create a separate model for tracking access attempts
//         // For now, we'll just log it
//         console.log(`Student ${studentId} accessed quiz ${quizId} with code ${accessCode}`);

//         // If you have a QuizAccessLog model:
//         // await QuizAccessLog.create({
//         //     quiz: quizId,
//         //     student: studentId,
//         //     accessCode: accessCode,
//         //     accessedAt: new Date(),
//         // });
//     } catch (error) {
//         console.error("Error recording access:", error);
//         // Don't fail the request if logging fails
//     }
// }


/**
 * Submit standalone quiz (Student)
 * POST /api/student/standalone/quizzes/:quizId/submit
 */

const submitStandaloneQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { answers = [], timeTaken = 0 } = req.body;

        // Validate input
        if (!answers || !Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: "Invalid answers data",
            });
        }


        const studentId = req.user.id;

        // Get quiz (must be published)
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            isPublished: true,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Verify Batch Access
        const hasAccess = await checkBatchAccess(quiz, studentId);
        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this quiz (batch-restricted)",
            });
        }

        // Check attempts
        const attemptsCount = await StandaloneQuizAttempt.countDocuments({
            quiz: quizId,
            student: studentId,
        });

        if (attemptsCount >= quiz.maxAttempts) {
            return res.status(403).json({
                success: false,
                message: `You have reached the maximum attempts (${quiz.maxAttempts}) for this quiz`,
                data: {
                    maxAttempts: quiz.maxAttempts,
                    attemptsCount: attemptsCount,
                },
            });
        }

        // // Check if already passed
        const hasPassed = await StandaloneQuizAttempt.findOne({
            quiz: quizId,
            student: studentId,
            passed: true,
        });

        if (hasPassed) {
            return res.status(403).json({
                success: false,
                message: "You have already passed this quiz",
                data: {
                    passed: true,
                    attemptNo: hasPassed.attemptNo,
                    score: hasPassed.score,
                    percentage: hasPassed.percentage,
                },
            });
        }

        // Get questions with correct answers
        const questions = await StandaloneQuizQuestion.find({
            quiz: quizId,
        })
            .select("+correctAnswer")
            .sort({ order: 1 });

        if (questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No questions found for this quiz",
            });
        }

        // Calculate attempt number
        const attemptNo = attemptsCount + 1;

        // Process answers
        let score = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let unattemptedCount = 0;
        const answerSheet = [];

        for (const question of questions) {
            // Find submitted answer
            const submitted = answers.find(
                (a) => a.question?.toString() === question._id.toString()
            );

            const selectedOption = submitted !== undefined && submitted !== null
                ? Number(submitted.selectedOption)
                : null;

            // Check if answer is correct
            let isCorrect = false;
            if (selectedOption !== null && selectedOption !== undefined) {
                isCorrect = selectedOption === question.correctAnswer;
            }

            const marksAwarded = isCorrect ? (question.marks || 1) : 0;

            if (isCorrect) {
                score += (question.marks || 1);
                correctCount++;
            } else if (selectedOption !== null && selectedOption !== undefined) {
                wrongCount++;
            } else {
                unattemptedCount++;
            }

            // Get selected option text
            const selectedOptionText = (selectedOption !== null && selectedOption !== undefined && question.options && question.options[selectedOption])
                ? question.options[selectedOption]
                : null;

            // Get correct option text
            const correctOptionText = (question.correctAnswer !== null && question.correctAnswer !== undefined && question.options && question.options[question.correctAnswer])
                ? question.options[question.correctAnswer]
                : null;

            answerSheet.push({
                questionId: question._id,
                question: question.question,
                options: question.options || [],
                selectedOption: selectedOption,
                selectedOptionText: selectedOptionText,
                correctOption: question.correctAnswer,
                correctOptionText: correctOptionText,
                isCorrect: isCorrect,
                marksAwarded: marksAwarded,
                marks: question.marks || 1,
                explanation: question.explanation || "",
                image: question.image || "",
                order: question.order || 0,
            });
        }

        // Calculate results
        const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
        const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;
        const passed = score >= quiz.passingMarks;
        // ✅ FIX: Create attempt with ALL required fields
        const attempt = await StandaloneQuizAttempt.create({
            student: req.user.id,  // ✅ Required field
            quiz: quiz._id,       // ✅ Required field
            attemptNo: attemptNo,
            score: score,
            totalMarks: totalMarks,
            percentage: percentage,
            passed: passed,
            startedAt: new Date(Date.now() - (timeTaken || 0) * 1000),
            completedAt: new Date(),
            timeTaken: timeTaken || 0,
            answers: answerSheet.map(a => ({
                question: a.questionId,
                selectedOption: a.selectedOption,
                correctOption: a.correctOption,
                isCorrect: a.isCorrect,
                marksAwarded: a.marksAwarded,
            })),
        });

        // Update quiz statistics
        await StandaloneQuiz.findByIdAndUpdate(quizId, {
            $inc: { totalAttempts: 1 },
            $set: {
                averageScore: await calculateAverageScore(quizId),
            },
        });

        // Prepare response data
        const responseData = {
            quizId: quiz._id,
            quizTitle: quiz.title,
            attemptId: attempt._id,
            attemptNo: attemptNo,
            score: score,
            totalMarks: totalMarks,
            percentage: percentage,
            passed: passed,
            correctCount: correctCount,
            wrongCount: wrongCount,
            unattemptedCount: unattemptedCount,
            totalQuestions: questions.length,
            passingMarks: quiz.passingMarks,
            timeTaken: timeTaken || 0,
            answerSheet: answerSheet,
            message: passed
                ? "✅ Quiz passed successfully!"
                : "❌ Quiz failed. Please try again.",
        };

        // If failed, include feedback
        if (!passed) {
            responseData.feedback = {
                message: `You need ${quiz.passingMarks - score} more marks to pass.`,
                requiredMarks: quiz.passingMarks,
                currentScore: score,
            };
        }

        return res.status(200).json({
            success: true,
            data: responseData,
        });

    } catch (error) {
        console.error("Submit standalone quiz error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to submit quiz",
        });
    }
};

/**
 * Helper function to calculate average score
 */
async function calculateAverageScore(quizId) {
    try {
        const attempts = await StandaloneQuizAttempt.find({ quiz: quizId });
        if (attempts.length === 0) return 0;

        const totalScore = attempts.reduce((sum, a) => sum + a.percentage, 0);
        return Math.round(totalScore / attempts.length);
    } catch (error) {
        console.error("Error calculating average score:", error);
        return 0;
    }
}

// controllers/studentStandaloneQuizController.js

/**
 * Get quiz attempts history (Student)
 * GET /api/student/standalone/quizzes/:quizId/attempts
 */
const getQuizAttempts = async (req, res) => {
    try {
        const { quizId } = req.params;

        if (!req.user || !req.user.id) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized. Please login.",
            });
        }

        const studentId = req.user.id;

        // Get quiz details
        const quiz = await StandaloneQuiz.findOne({
            _id: quizId,
            isPublished: true,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Get all attempts for this student with populated question data
        const attempts = await StandaloneQuizAttempt.find({
            quiz: quizId,
            student: studentId,
        })
            .sort({ createdAt: -1 })
            .populate({
                path: 'answers.question',
                model: 'StandaloneQuizQuestion',
                select: 'question options correctAnswer explanation marks order image',
            })
            .lean();

        // Format attempts with full question data
        const formattedAttempts = attempts.map((attempt) => {
            // Format answers with full question details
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
                    image: question?.image || "",
                    order: question?.order || 0,
                };
            });

            // Calculate counts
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
                correctCount: correctCount,
                wrongCount: wrongCount,
                unattemptedCount: unattemptedCount,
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
                    maxAttempts: quiz.maxAttempts,
                },
                attempts: formattedAttempts,
                totalAttempts: formattedAttempts.length,
            },
        });

    } catch (error) {
        console.error("Get quiz attempts error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch attempts",
        });
    }
};
module.exports = {
    getStudentStandaloneQuizzes,
    getStudentStandaloneQuizById,
    verifyAccessCode,
    submitStandaloneQuiz,
    getQuizAttempts, // ✅ Add this
};

