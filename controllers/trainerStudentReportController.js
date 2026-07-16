// controllers/trainerStudentReportController.js
const User = require("../models/User");
const StudentCourse = require("../models/StudentCourse");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const Course = require("../models/Course");
const Topic = require("../models/Topic");
const Quiz = require("../models/Quiz");
const StandaloneQuiz = require("../models/StandaloneQuiz");

/**
 * Get all students with basic info (Trainer)
 * GET /api/trainer/students
 */
const getAllStudents = async (req, res) => {
    try {
        const { page = 1, limit = 10, search = "", status = "all" } = req.query;

        const query = { role: "student" };

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const students = await User.find(query)
            .select("-password -__v")
            .skip(skip)
            .limit(parseInt(limit))
            .sort({ createdAt: -1 });

        const totalStudents = await User.countDocuments(query);

        const studentsWithStats = await Promise.all(
            students.map(async (student) => {
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

                const recentActivity = await StudentQuizAttempt.findOne({
                    student: student._id,
                    createdAt: { $gte: thirtyDaysAgo },
                });

                const recentStandaloneActivity = await StandaloneQuizAttempt.findOne({
                    student: student._id,
                    createdAt: { $gte: thirtyDaysAgo },
                });

                const isActive = !!(recentActivity || recentStandaloneActivity);

                return {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    isActive: isActive,
                    createdAt: student.createdAt,
                };
            })
        );

        let filteredStudents = studentsWithStats;
        if (status === "active") {
            filteredStudents = studentsWithStats.filter(s => s.isActive);
        } else if (status === "inactive") {
            filteredStudents = studentsWithStats.filter(s => !s.isActive);
        }

        return res.status(200).json({
            success: true,
            data: {
                students: filteredStudents,
                totalStudents: filteredStudents.length,
                totalPages: Math.ceil(totalStudents / parseInt(limit)),
                currentPage: parseInt(page),
                limit: parseInt(limit),
            },
        });

    } catch (error) {
        console.error("Get all students error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch students",
        });
    }
};

/**
 * Get student detailed report with analytics (Trainer)
 * GET /api/trainer/students/:studentId/report
 */
const getStudentReport = async (req, res) => {
    try {
        const { studentId } = req.params;

        const student = await User.findById(studentId).select("-password -__v");
        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // ==================== COURSE PROGRESS ====================
        const courseEnrollments = await StudentCourse.find({ student: studentId })
            .populate({
                path: "course",
                select: "title description thumbnail",
            });

        const courseProgress = courseEnrollments.map(enrollment => ({
            courseId: enrollment.course._id,
            courseTitle: enrollment.course.title,
            courseDescription: enrollment.course.description,
            courseThumbnail: enrollment.course.thumbnail,
            progress: enrollment.progress,
            completed: enrollment.completed,
            completedAt: enrollment.completedAt,
            totalTopics: enrollment.totalTopics,
            completedTopics: enrollment.completedTopics,
            enrolledAt: enrollment.enrolledAt,
        }));

        // ==================== QUIZ PERFORMANCE ====================
        // Course Quizzes
        const courseQuizAttempts = await StudentQuizAttempt.find({ student: studentId })
            .populate({
                path: "quiz",
                select: "title totalMarks passingMarks",
            })
            .populate({
                path: "topic",
                select: "topicName",
            })
            .populate({
                path: "course",
                select: "title",
            })
            .sort({ createdAt: -1 });

        // Standalone Quizzes
        const standaloneQuizAttempts = await StandaloneQuizAttempt.find({ student: studentId })
            .populate({
                path: "quiz",
                select: "title totalMarks passingMarks",
            })
            .sort({ createdAt: -1 });

        // ==================== STATISTICS ====================
        const totalEnrolledCourses = courseEnrollments.length;
        const completedCourses = courseEnrollments.filter(e => e.completed).length;

        const totalCourseQuizAttempts = courseQuizAttempts.length;
        const totalStandaloneQuizAttempts = standaloneQuizAttempts.length;
        const totalQuizAttempts = totalCourseQuizAttempts + totalStandaloneQuizAttempts;

        const passedCourseQuizzes = courseQuizAttempts.filter(a => a.passed).length;
        const passedStandaloneQuizzes = standaloneQuizAttempts.filter(a => a.passed).length;
        const totalPassedQuizzes = passedCourseQuizzes + passedStandaloneQuizzes;

        const allAttempts = [...courseQuizAttempts, ...standaloneQuizAttempts];
        const avgScore = allAttempts.length > 0
            ? Math.round(allAttempts.reduce((sum, a) => sum + a.percentage, 0) / allAttempts.length)
            : 0;

        // ==================== CHART DATA ====================
        // 1. Score Distribution (count of attempts in each range)
        const scoreDistribution = [
            { range: "0-20%", count: 0 },
            { range: "21-40%", count: 0 },
            { range: "41-60%", count: 0 },
            { range: "61-80%", count: 0 },
            { range: "81-100%", count: 0 },
        ];

        allAttempts.forEach(attempt => {
            const score = attempt.percentage;
            if (score <= 20) scoreDistribution[0].count++;
            else if (score <= 40) scoreDistribution[1].count++;
            else if (score <= 60) scoreDistribution[2].count++;
            else if (score <= 80) scoreDistribution[3].count++;
            else scoreDistribution[4].count++;
        });

        // 2. Course Quiz Pass/Fail
        const courseQuizStats = {
            passed: passedCourseQuizzes,
            failed: totalCourseQuizAttempts - passedCourseQuizzes,
            total: totalCourseQuizAttempts,
        };

        // 3. Standalone Quiz Pass/Fail
        const standaloneQuizStats = {
            passed: passedStandaloneQuizzes,
            failed: totalStandaloneQuizAttempts - passedStandaloneQuizzes,
            total: totalStandaloneQuizAttempts,
        };

        // 4. Overall Quiz Pass/Fail
        const overallQuizStats = {
            passed: totalPassedQuizzes,
            failed: totalQuizAttempts - totalPassedQuizzes,
            total: totalQuizAttempts,
        };

        // 5. Recent Quiz Scores (last 10 attempts)
        const recentScores = allAttempts
            .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
            .slice(0, 10)
            .map(a => ({
                label: a.quiz?.title ? a.quiz.title.substring(0, 15) + '...' : "Quiz",
                score: a.percentage,
                passed: a.passed,
                date: a.completedAt,
            }));

        // ==================== QUIZZES DATA ====================
        const courseQuizzes = courseQuizAttempts.map(attempt => ({
            quizId: attempt.quiz?._id,
            quizTitle: attempt.quiz?.title || "Unknown Quiz",
            topicName: attempt.topic?.topicName || "Unknown Topic",
            courseName: attempt.course?.title || "Unknown Course",
            attemptNo: attempt.attemptNo,
            score: attempt.score,
            totalMarks: attempt.totalMarks,
            percentage: attempt.percentage,
            passed: attempt.passed,
            timeTaken: attempt.timeTaken,
            completedAt: attempt.completedAt,
        }));

        const standaloneQuizzes = standaloneQuizAttempts.map(attempt => ({
            quizId: attempt.quiz?._id,
            quizTitle: attempt.quiz?.title || "Unknown Quiz",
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
                student: {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    joinedAt: student.createdAt,
                },
                statistics: {
                    totalEnrolledCourses,
                    completedCourses,
                    totalQuizAttempts,
                    totalPassedQuizzes,
                    avgScore,
                },
                courseProgress,
                chartData: {
                    scoreDistribution: scoreDistribution,
                    courseQuizStats: courseQuizStats,
                    standaloneQuizStats: standaloneQuizStats,
                    overallQuizStats: overallQuizStats,
                    recentScores: recentScores,
                },
                courseQuizzes: courseQuizzes,
                standaloneQuizzes: standaloneQuizzes,
            },
        });

    } catch (error) {
        console.error("Get student report error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch student report",
        });
    }
};

/**
 * Get student statistics (Trainer dashboard)
 * GET /api/trainer/students/statistics
 */
const getStudentStatistics = async (req, res) => {
    try {
        const totalStudents = await User.countDocuments({ role: "student" });

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const activeStudents = await StudentQuizAttempt.distinct("student", {
            createdAt: { $gte: thirtyDaysAgo },
        });

        const activeStandaloneStudents = await StandaloneQuizAttempt.distinct("student", {
            createdAt: { $gte: thirtyDaysAgo },
        });

        const allActiveStudents = new Set([...activeStudents, ...activeStandaloneStudents]);
        const activeStudentsCount = allActiveStudents.size;

        const enrolledStudents = await StudentCourse.distinct("student");
        const enrolledStudentsCount = enrolledStudents.length;

        const completedStudents = await StudentCourse.distinct("student", {
            completed: true,
        });
        const completedStudentsCount = completedStudents.length;

        const allProgress = await StudentCourse.find({}).select("progress");
        const avgProgress = allProgress.length > 0
            ? Math.round(allProgress.reduce((sum, c) => sum + c.progress, 0) / allProgress.length)
            : 0;

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const recentStudents = await User.countDocuments({
            role: "student",
            createdAt: { $gte: sevenDaysAgo },
        });

        return res.status(200).json({
            success: true,
            data: {
                totalStudents,
                activeStudents: activeStudentsCount,
                enrolledStudents: enrolledStudentsCount,
                completedStudents: completedStudentsCount,
                averageProgress: avgProgress,
                recentStudents,
            },
        });

    } catch (error) {
        console.error("Get student statistics error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch student statistics",
        });
    }
};

module.exports = {
    getAllStudents,
    getStudentReport,
    getStudentStatistics,
};