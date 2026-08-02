// controllers/studentController.js
const Course = require("../models/Course");
const Topic = require("../models/Topic");
const EnrollCourse = require("../models/StudentCourse");
const StudentCourse = require("../models/StudentCourse");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const Quiz = require("../models/Quiz");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const Question = require("../models/Question");
const User = require("../models/User");

/**
 * Get all published courses with enrollment status
 */
const getPublishedCourses = async (req, res) => {
    try {
        const student = await User.findById(req.user.id);
        const studentBatch = student?.batch;

        const query = {
            isPublished: true,
            $or: [
                { batches: { $size: 0 } },
                { batches: { $exists: false } },
                ...(studentBatch ? [{ batches: studentBatch }] : []),
            ],
        };

        const courses = await Course.find(query)
            .populate("trainer", "name email")
            .sort({ createdAt: -1 });

        const enrollments = await StudentCourse.find({
            student: req.user.id,
        }).select("course");

        const enrolledCourseIds = enrollments.map(
            (item) => item.course.toString()
        );

        const updatedCourses = courses.map((course) => ({
            ...course.toObject(),
            isEnrolled: enrolledCourseIds.includes(
                course._id.toString()
            ),
        }));

        return res.status(200).json({
            success: true,
            count: updatedCourses.length,
            courses: updatedCourses,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get course by ID with enrollment status
 */
const getCourseById = async (req, res) => {
    try {
        const course = await Course.findOne({
            _id: req.params.courseId,
            isPublished: true,
        }).populate(
            "trainer",
            "name email"
        );

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        const student = await User.findById(req.user.id);
        const studentBatch = student?.batch;

        if (course.batches && course.batches.length > 0) {
            if (!studentBatch || !course.batches.some(b => b.toString() === studentBatch.toString())) {
                return res.status(403).json({
                    success: false,
                    message: "You do not have access to this course (batch-restricted)",
                });
            }
        }

        const enrollment = await EnrollCourse.findOne({
            student: req.user.id,
            course: course._id,
        });

        return res.status(200).json({
            success: true,
            course: {
                ...course.toObject(),
                isEnrolled: !!enrollment,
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
 * Get enrolled courses with progress
 */
const getEnrolledCourses = async (req, res) => {
    try {
        const enrollments = await StudentCourse.find({
            student: req.user.id,
        })
            .populate({
                path: "course",
                populate: {
                    path: "trainer",
                    select: "name email",
                },
            })
            .populate("currentTopic", "topicName order")
            .sort({ createdAt: -1 });

        const courses = enrollments.map((enrollment) => ({
            _id: enrollment.course._id,
            title: enrollment.course.title,
            description: enrollment.course.description,
            thumbnail: enrollment.course.thumbnail,
            trainer: enrollment.course.trainer,
            progress: enrollment.progress,
            completed: enrollment.completed,
            completedAt: enrollment.completedAt,
            currentTopic: enrollment.currentTopic,
            totalTopics: enrollment.totalTopics,
            completedTopics: enrollment.completedTopics,
            enrolledAt: enrollment.enrolledAt,
        }));

        return res.status(200).json({
            success: true,
            count: courses.length,
            courses,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get course topics with progress (only published topics)
 */
const getCourseTopics = async (req, res) => {
    try {
        const { courseId } = req.params;

        // Get only published topics of the course
        const topics = await Topic.find({
            course: courseId,
            isPublished: true, // Only show published topics
        }).sort({ order: 1 });

        // Get student's progress
        const progress = await StudentTopicProgress.find({
            student: req.user.id,
            course: courseId,
        });

        // Create lookup map
        const progressMap = {};
        progress.forEach((item) => {
            progressMap[item.topic.toString()] = item;
        });

        // Merge topic + progress
        const result = topics.map((topic) => {
            const p = progressMap[topic._id.toString()];

            return {
                _id: topic._id,
                topicName: topic.topicName,
                description: topic.description,
                videoUrl: topic.videoUrl,
                order: topic.order,
                isPublished: topic.isPublished,
                notesContent: topic.notesContent || "",
                notesPdfUrl: topic.notesPdfUrl || "",
                hasNotes: topic.hasNotes || false,
                codeExamples: topic.codeExamples || [],
                status: p?.status || "locked",
                progress: p?.progress || 0,
                videoCompleted: p?.videoCompleted || false,
                quizzesCompleted: p?.quizzesCompleted || 0,
                totalQuizzes: p?.totalQuizzes || 0,
                completedAt: p?.completedAt || null,
            };
        });

        return res.status(200).json({
            success: true,
            topics: result,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get topic quizzes (only published quizzes)
 */
const getTopicQuizzes = async (req, res) => {
    try {
        const { topicId } = req.params;

        // Check if topic is published
        const topic = await Topic.findOne({
            _id: topicId,
            isPublished: true,
        });

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found or not published",
            });
        }

        // Check if student has access to this topic
        const topicProgress = await StudentTopicProgress.findOne({
            student: req.user.id,
            topic: topicId,
        });

        if (!topicProgress || topicProgress.status === "locked") {
            return res.status(403).json({
                success: false,
                message: "Complete the previous topic first.",
            });
        }

        // Get Published Quizzes
        const quizzes = await Quiz.find({
            topic: topicId,
            isPublished: true,
        }).sort({
            order: 1,
        });

        // Get ALL attempts (latest first)
        const attempts = await StudentQuizAttempt.find({
            student: req.user.id,
            topic: topicId,
        }).sort({
            attemptNo: -1,
        });

        // Latest attempt of every quiz
        const latestAttempts = {};
        attempts.forEach((attempt) => {
            const quizId = attempt.quiz.toString();
            if (!latestAttempts[quizId]) {
                latestAttempts[quizId] = attempt;
            }
        });

        const result = quizzes.map((quiz) => {
            const attempt = latestAttempts[quiz._id.toString()];

            return {
                _id: quiz._id,
                title: quiz.title,
                description: quiz.description,
                order: quiz.order,
                passingMarks: quiz.passingMarks,
                totalMarks: quiz.totalMarks,
                timeLimit: quiz.timeLimit,
                isMandatory: quiz.isMandatory,
                attempted: !!attempt,
                passed: attempt?.passed || false,
                score: attempt?.score || 0,
                percentage: attempt?.percentage || 0,
                attemptNo: attempt?.attemptNo || 0,
            };
        });

        return res.status(200).json({
            success: true,
            count: result.length,
            quizzes: result,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get quiz details for taking quiz
 */
const getQuizDetails = async (req, res) => {
    try {
        const { quizId } = req.params;

        // Get quiz (only if published)
        const quiz = await Quiz.findOne({
            _id: quizId,
            isPublished: true,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Check if topic is published
        const topic = await Topic.findOne({
            _id: quiz.topic,
            isPublished: true,
        });

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found or not published",
            });
        }

        // Check whether topic is unlocked
        const topicProgress = await StudentTopicProgress.findOne({
            student: req.user.id,
            topic: quiz.topic,
        });

        if (!topicProgress || topicProgress.status === "locked") {
            return res.status(403).json({
                success: false,
                message: "Complete the previous topic first.",
            });
        }

        // Get questions (without correct answers)
        const questions = await Question.find({
            quiz: quizId,
        }).sort({ order: 1 });

        const formattedQuestions = questions.map((question) => ({
            _id: question._id,
            question: question.question,
            options: question.options,
            marks: question.marks,
            order: question.order,
            image: question.image || "",
        }));

        return res.status(200).json({
            success: true,
            quiz: {
                _id: quiz._id,
                title: quiz.title,
                description: quiz.description,
                passingMarks: quiz.passingMarks,
                totalMarks: quiz.totalMarks,
                timeLimit: quiz.timeLimit,
                order: quiz.order,
            },
            totalQuestions: formattedQuestions.length,
            questions: formattedQuestions,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Submit quiz and calculate results
 */
const submitQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { answers = [], timeTaken = 0 } = req.body;

        // Validate answers
        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: "Invalid answers data",
            });
        }

        // Get Quiz with populated data (only if published)
        const quiz = await Quiz.findOne({
            _id: quizId,
            isPublished: true,
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found",
            });
        }

        // Get Topic
        const topic = await Topic.findOne({
            _id: quiz.topic,
            isPublished: true,
        });

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found or not published",
            });
        }

        const courseId = topic.course;

        // Get Course
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        // Get or create StudentCourse
        let studentCourse = await StudentCourse.findOne({
            student: req.user.id,
            course: courseId,
        });

        // If student course doesn't exist, create it
        if (!studentCourse) {
            const totalTopics = await Topic.countDocuments({
                course: courseId,
                isPublished: true, // Only count published topics
            });

            studentCourse = await StudentCourse.create({
                student: req.user.id,
                course: courseId,
                totalTopics: totalTopics,
                currentTopic: topic._id,
                progress: 0,
                completedTopics: 0,
            });
        }

        // Check Topic Progress
        let topicProgress = await StudentTopicProgress.findOne({
            student: req.user.id,
            topic: quiz.topic,
        });

        // If topic progress doesn't exist, create it
        if (!topicProgress) {
            const totalQuizzes = await Quiz.countDocuments({
                topic: quiz.topic,
                isPublished: true,
            });

            topicProgress = await StudentTopicProgress.create({
                student: req.user.id,
                course: courseId,
                topic: quiz.topic,
                status: "unlocked",
                totalQuizzes: totalQuizzes,
                progress: 0,
                quizzesCompleted: 0,
            });
        }

        if (topicProgress.status === "locked") {
            return res.status(403).json({
                success: false,
                message: "Complete previous topics first.",
            });
        }

        // Get Questions with correct answers
        const questions = await Question.find({
            quiz: quizId,
        })
            .select("+correctAnswer")
            .sort({ order: 1 })
            .lean();

        if (questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No questions found for this quiz.",
            });
        }

        // Calculate attempt number
        const attemptNo = (await StudentQuizAttempt.countDocuments({
            student: req.user.id,
            quiz: quizId,
        })) + 1;

        // Process answers
        let score = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let unattemptedCount = 0;
        const answerSheet = [];

        for (const question of questions) {
            const submitted = answers.find(
                (answer) => {
                    const answerQuestionId = answer.question?.toString() || answer.question;
                    return answerQuestionId === question._id.toString();
                }
            );

            const selectedOption = submitted ? Number(submitted.selectedOption) : null;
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

            const selectedOptionText = (selectedOption !== null && selectedOption !== undefined && question.options && question.options[selectedOption])
                ? question.options[selectedOption]
                : null;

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
        const totalMarks = quiz.totalMarks || questions.reduce((sum, q) => sum + (q.marks || 1), 0);
        const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;
        const passed = score >= (quiz.passingMarks || 0);

        // Save Quiz Attempt
        const attempt = await StudentQuizAttempt.create({
            student: req.user.id,
            course: courseId,
            topic: quiz.topic,
            quiz: quiz._id,
            attemptNo,
            score,
            totalMarks: totalMarks,
            percentage,
            passed,
            startedAt: new Date(Date.now() - timeTaken * 1000),
            completedAt: new Date(),
            timeTaken,
            answers: answerSheet.map(a => ({
                question: a.questionId,
                selectedOption: a.selectedOption,
                correctOption: a.correctOption,
                isCorrect: a.isCorrect,
                marksAwarded: a.marksAwarded,
            })),
        });

        // Update topic progress
        const passedQuizIds = await StudentQuizAttempt.distinct("quiz", {
            student: req.user.id,
            topic: quiz.topic,
            passed: true,
        });

        const totalQuizzesForTopic = await Quiz.countDocuments({
            topic: quiz.topic,
            isPublished: true,
        });

        topicProgress.quizzesCompleted = passedQuizIds.length;
        topicProgress.totalQuizzes = totalQuizzesForTopic;
        topicProgress.progress = Math.round(
            (passedQuizIds.length / totalQuizzesForTopic) * 100
        );
        topicProgress.lastAccessedAt = new Date();

        let topicCompleted = false;
        let nextTopicUnlocked = false;
        let courseCompleted = false;
        let nextTopicData = null;

        // Check if all quizzes are passed
        if (passedQuizIds.length >= totalQuizzesForTopic && totalQuizzesForTopic > 0) {
            topicCompleted = true;
            topicProgress.status = "completed";
            topicProgress.progress = 100;
            topicProgress.completedAt = new Date();
            topicProgress.videoCompleted = true;

            const currentTopic = await Topic.findById(quiz.topic);
            const totalTopics = await Topic.countDocuments({
                course: courseId,
                isPublished: true,
            });

            // Get next published topic
            const nextTopic = await Topic.findOne({
                course: courseId,
                isPublished: true,
                order: { $gt: currentTopic.order },
            }).sort({ order: 1 });

            if (nextTopic) {
                nextTopicData = {
                    id: nextTopic._id,
                    name: nextTopic.topicName,
                    order: nextTopic.order,
                };

                let nextTopicProgress = await StudentTopicProgress.findOne({
                    student: req.user.id,
                    topic: nextTopic._id,
                });

                if (!nextTopicProgress) {
                    const nextTotalQuizzes = await Quiz.countDocuments({
                        topic: nextTopic._id,
                        isPublished: true,
                    });
                    nextTopicProgress = await StudentTopicProgress.create({
                        student: req.user.id,
                        course: courseId,
                        topic: nextTopic._id,
                        status: "unlocked",
                        totalQuizzes: nextTotalQuizzes,
                        progress: 0,
                        quizzesCompleted: 0,
                    });
                } else if (nextTopicProgress.status === "locked") {
                    nextTopicProgress.status = "unlocked";
                    await nextTopicProgress.save();
                    nextTopicUnlocked = true;
                }
            }

            // Update Student Course
            const completedTopics = await StudentTopicProgress.countDocuments({
                student: req.user.id,
                course: courseId,
                status: "completed",
            });

            studentCourse.completedTopics = completedTopics;
            studentCourse.progress = Math.round(
                (completedTopics / studentCourse.totalTopics) * 100
            );
            studentCourse.lastCompletedTopic = currentTopic._id;

            if (nextTopic) {
                studentCourse.currentTopic = nextTopic._id;
            } else {
                studentCourse.currentTopic = null;
                studentCourse.completed = true;
                studentCourse.completedAt = new Date();
                studentCourse.progress = 100;
                courseCompleted = true;
            }

            await studentCourse.save();
        } else {
            const completedTopics = await StudentTopicProgress.countDocuments({
                student: req.user.id,
                course: courseId,
                status: "completed",
            });

            studentCourse.completedTopics = completedTopics;
            studentCourse.progress = Math.round(
                (completedTopics / studentCourse.totalTopics) * 100
            );
            await studentCourse.save();
        }

        await topicProgress.save();

        // Prepare response data
        const responseData = {
            quizId: quiz._id,
            quizTitle: quiz.title || "Quiz",
            attemptId: attempt._id,
            attemptNo,
            score,
            totalMarks: totalMarks,
            percentage,
            passed,
            correctCount,
            wrongCount,
            unattemptedCount,
            totalQuestions: questions.length,
            passingMarks: quiz.passingMarks || 0,
            timeTaken: timeTaken,
            answerSheet: answerSheet,
            topicCompleted,
            nextTopicUnlocked,
            nextTopic: nextTopicData,
            quizzesCompleted: topicProgress.quizzesCompleted,
            totalQuizzes: topicProgress.totalQuizzes,
            topicProgress: topicProgress.progress,
            courseCompleted,
            courseProgress: studentCourse.progress || 0,
            completedTopics: studentCourse.completedTopics || 0,
            totalTopics: studentCourse.totalTopics || 0,
            message: passed
                ? topicCompleted
                    ? "🎉 Congratulations! Topic completed successfully!"
                    : "✅ Quiz passed successfully!"
                : "❌ Quiz failed. Please try again.",
        };

        if (!passed) {
            responseData.feedback = {
                message: `You need ${(quiz.passingMarks || 0) - score} more marks to pass.`,
                requiredMarks: quiz.passingMarks || 0,
                currentScore: score,
            };
        }

        return res.status(200).json({
            success: true,
            data: responseData,
        });

    } catch (error) {
        console.error("Submit Quiz Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Internal server error",
        });
    }
};

module.exports = {
    getPublishedCourses,
    getCourseTopics,
    getCourseById,
    getEnrolledCourses,
    getTopicQuizzes,
    getQuizDetails,
    submitQuiz,
};