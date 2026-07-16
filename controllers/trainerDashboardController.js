// controllers/trainerDashboardController.js
const User = require("../models/User");
const StudentCourse = require("../models/StudentCourse");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const Course = require("../models/Course");
const Batch = require("../models/Batch");
const StandaloneQuiz = require("../models/StandaloneQuiz");

/**
 * Get trainer dashboard statistics (scoped to trainer's resources, or global for admin)
 * GET /api/trainer/dashboard/statistics
 */
const getDashboardStatistics = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const isAdmin = req.user.role === "admin";

        // 1. Trainer's batches and students
        const trainerBatches = isAdmin
            ? await Batch.find({})
            : await Batch.find({ trainer: trainerId });
        const batchIds = trainerBatches.map(b => b._id);

        const totalStudents = isAdmin
            ? await User.countDocuments({ role: "student" })
            : await User.countDocuments({ role: "student", batch: { $in: batchIds } });

        // 2. Active students (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const activeCourseStudents = await StudentQuizAttempt.distinct("student", {
            ...(isAdmin ? {} : { student: { $in: await User.find({ batch: { $in: batchIds } }).distinct("_id") } }),
            createdAt: { $gte: thirtyDaysAgo },
        });
        const activeStandaloneStudents = await StandaloneQuizAttempt.distinct("student", {
            ...(isAdmin ? {} : { student: { $in: await User.find({ batch: { $in: batchIds } }).distinct("_id") } }),
            createdAt: { $gte: thirtyDaysAgo },
        });
        const allActiveStudents = new Set([...activeCourseStudents, ...activeStandaloneStudents]);
        const activeStudents = allActiveStudents.size;

        // 3. Trainer's courses & enrollments
        const trainerCourses = isAdmin
            ? await Course.find({})
            : await Course.find({ trainer: trainerId });
        const courseIds = trainerCourses.map(c => c._id);
        const totalCourses = courseIds.length;

        const enrolledCount = await StudentCourse.countDocuments({ course: { $in: courseIds } });
        const completedCount = await StudentCourse.countDocuments({ course: { $in: courseIds }, completed: true });

        // Average progress in trainer's courses
        const allProgress = await StudentCourse.find({ course: { $in: courseIds } }).select("progress");
        const avgProgress = allProgress.length > 0
            ? Math.round(allProgress.reduce((sum, c) => sum + c.progress, 0) / allProgress.length)
            : 0;

        // 4. Trainer's standalone quizzes & attempts
        const trainerQuizzes = isAdmin
            ? await StandaloneQuiz.find({})
            : await StandaloneQuiz.find({ createdBy: trainerId });
        const quizIds = trainerQuizzes.map(q => q._id);
        const totalQuizzes = quizIds.length;

        const totalQuizAttempts = await StandaloneQuizAttempt.countDocuments({ quiz: { $in: quizIds } });
        const totalPassed = await StandaloneQuizAttempt.countDocuments({ quiz: { $in: quizIds }, passed: true });

        return res.status(200).json({
            success: true,
            data: {
                totalStudents,
                activeStudents,
                totalBatches: trainerBatches.length,
                totalCourses,
                enrolledStudents: enrolledCount,
                completedStudents: completedCount,
                averageProgress: avgProgress,
                totalQuizzes,
                totalQuizAttempts,
                passRate: totalQuizAttempts > 0
                    ? Math.round((totalPassed / totalQuizAttempts) * 100)
                    : 0,
            },
        });

    } catch (error) {
        console.error("Get dashboard statistics error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch dashboard statistics",
        });
    }
};

/**
 * Get recent students in trainer's batches (or all students for admin)
 * GET /api/trainer/dashboard/recent-students
 */
const getRecentStudents = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const isAdmin = req.user.role === "admin";
        const { limit = 5 } = req.query;

        const trainerBatches = isAdmin
            ? await Batch.find({})
            : await Batch.find({ trainer: trainerId });
        const batchIds = trainerBatches.map(b => b._id);

        const students = await User.find({ role: "student", ...(isAdmin ? {} : { batch: { $in: batchIds } }) })
            .select("name email avatar batch")
            .populate("batch", "name code")
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        // Get activity status
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const studentsWithStatus = await Promise.all(
            students.map(async (student) => {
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
                    avatar: student.avatar,
                    batchName: student.batch ? student.batch.name : "Unassigned",
                    batchCode: student.batch ? student.batch.code : "",
                    isActive,
                };
            })
        );

        return res.status(200).json({
            success: true,
            data: studentsWithStatus,
        });

    } catch (error) {
        console.error("Get recent students error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch recent students",
        });
    }
};

/**
 * Get top performers among trainer's students (or all students for admin)
 * GET /api/trainer/dashboard/top-performers
 */
const getTopPerformers = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const isAdmin = req.user.role === "admin";
        const { limit = 5 } = req.query;

        const trainerBatches = isAdmin
            ? await Batch.find({})
            : await Batch.find({ trainer: trainerId });
        const batchIds = trainerBatches.map(b => b._id);

        const students = await User.find({ role: "student", ...(isAdmin ? {} : { batch: { $in: batchIds } }) })
            .select("_id name email avatar batch")
            .populate("batch", "name code");

        const trainerQuizzes = isAdmin
            ? await StandaloneQuiz.find({})
            : await StandaloneQuiz.find({ createdBy: trainerId });
        const quizIds = trainerQuizzes.map(q => q._id);

        const performers = await Promise.all(
            students.map(async (student) => {
                const standaloneAttempts = await StandaloneQuizAttempt.find({
                    student: student._id,
                    quiz: { $in: quizIds }
                }).select("percentage");

                if (standaloneAttempts.length === 0) return null;

                const avgScore = Math.round(
                    standaloneAttempts.reduce((sum, a) => sum + a.percentage, 0) / standaloneAttempts.length
                );

                return {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    avatar: student.avatar,
                    batchName: student.batch ? student.batch.name : "Unassigned",
                    averageScore: avgScore,
                    totalAttempts: standaloneAttempts.length,
                };
            })
        );

        const topPerformers = performers
            .filter(p => p !== null)
            .sort((a, b) => b.averageScore - a.averageScore)
            .slice(0, parseInt(limit));

        return res.status(200).json({
            success: true,
            data: topPerformers,
        });

    } catch (error) {
        console.error("Get top performers error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch top performers",
        });
    }
};

/**
 * Get chart data scoped to trainer's batches & courses (or global for admin)
 * GET /api/trainer/dashboard/chart-data
 */
const getDashboardChartData = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const isAdmin = req.user.role === "admin";

        const trainerBatches = isAdmin
            ? await Batch.find({})
            : await Batch.find({ trainer: trainerId });
        const batchIds = trainerBatches.map(b => b._id);

        // 1. Batch enrollment statistics
        const batchDistribution = trainerBatches.map(b => ({
            name: b.name,
            code: b.code,
            students: b.students.length,
        }));

        // 2. Course enrollment statistics
        const trainerCourses = isAdmin
            ? await Course.find({})
            : await Course.find({ trainer: trainerId });
        const courseEnrollmentDistribution = await Promise.all(
            trainerCourses.map(async (c) => {
                const count = await StudentCourse.countDocuments({ course: c._id });
                return {
                    title: c.title,
                    enrollments: count,
                };
            })
        );

        // 3. Weekly activity: quiz attempts on standalone quizzes
        const trainerQuizzes = isAdmin
            ? await StandaloneQuiz.find({})
            : await StandaloneQuiz.find({ createdBy: trainerId });
        const quizIds = trainerQuizzes.map(q => q._id);

        const weeklyData = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);

            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });

            const attempts = await StandaloneQuizAttempt.countDocuments({
                quiz: { $in: quizIds },
                createdAt: { $gte: date, $lt: nextDate },
            });

            weeklyData.push({
                day: dayName,
                attempts,
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                batchDistribution,
                courseEnrollments: courseEnrollmentDistribution,
                weeklyActivity: weeklyData,
            },
        });

    } catch (error) {
        console.error("Get dashboard chart data error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch chart data",
        });
    }
};

module.exports = {
    getDashboardStatistics,
    getRecentStudents,
    getTopPerformers,
    getDashboardChartData,
};