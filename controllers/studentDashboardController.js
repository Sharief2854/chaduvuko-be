// controllers/studentDashboardController.js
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
 * Get student dashboard data
 * GET /api/student/dashboard
 */
const getStudentDashboard = async (req, res) => {
    try {
        const studentId = req.user.id;

        // ==================== ENROLLED COURSES WITH PROGRESS ====================
        const enrolledCourses = await StudentCourse.find({ student: studentId })
            .populate({
                path: "course",
                select: "title description thumbnail trainer",
                populate: {
                    path: "trainer",
                    select: "name",
                },
            })
            .populate("currentTopic", "topicName order")
            .sort({ updatedAt: -1 });

        // Get topic progress for each course
        const coursesWithProgress = await Promise.all(
            enrolledCourses.map(async (enrollment) => {
                const topics = await Topic.find({ course: enrollment.course._id })
                    .select("_id topicName order")
                    .sort({ order: 1 });

                const topicProgress = await StudentTopicProgress.find({
                    student: studentId,
                    course: enrollment.course._id,
                });

                const completedTopics = topicProgress.filter(t => t.status === "completed").length;
                const totalTopics = topics.length;

                return {
                    courseId: enrollment.course._id,
                    courseTitle: enrollment.course.title,
                    courseDescription: enrollment.course.description,
                    courseThumbnail: enrollment.course.thumbnail,
                    trainerName: enrollment.course.trainer?.name || "Unknown",
                    progress: enrollment.progress,
                    completed: enrollment.completed,
                    totalTopics,
                    completedTopics,
                    currentTopic: enrollment.currentTopic,
                    enrolledAt: enrollment.enrolledAt,
                    topics: topics.map(t => ({
                        _id: t._id,
                        topicName: t.topicName,
                        order: t.order,
                        status: topicProgress.find(tp => tp.topic.toString() === t._id.toString())?.status || "locked",
                    })),
                };
            })
        );

        // ==================== STANDALONE QUIZ STATS ====================
        const standaloneAttempts = await StandaloneQuizAttempt.find({ student: studentId })
            .populate({
                path: "quiz",
                select: "title totalMarks passingMarks",
            })
            .sort({ createdAt: -1 });

        const totalStandaloneAttempts = standaloneAttempts.length;
        const passedStandalone = standaloneAttempts.filter(a => a.passed).length;
        const failedStandalone = totalStandaloneAttempts - passedStandalone;

        const standalonePassRate = totalStandaloneAttempts > 0
            ? Math.round((passedStandalone / totalStandaloneAttempts) * 100)
            : 0;

        // ==================== COURSE QUIZ STATS ====================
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

        const totalCourseAttempts = courseQuizAttempts.length;
        const passedCourse = courseQuizAttempts.filter(a => a.passed).length;
        const failedCourse = totalCourseAttempts - passedCourse;

        const coursePassRate = totalCourseAttempts > 0
            ? Math.round((passedCourse / totalCourseAttempts) * 100)
            : 0;

        // ==================== QUIZ PERFORMANCE DISTRIBUTION ====================
        const allAttempts = [...standaloneAttempts, ...courseQuizAttempts];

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

        // ==================== RECENT QUIZ PERFORMANCE (Last 10) ====================
        const recentQuizzes = allAttempts
            .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
            .slice(0, 10)
            .map(a => ({
                title: a.quiz?.title || "Unknown Quiz",
                score: a.percentage,
                passed: a.passed,
                type: a.quiz?.isStandalone ? "Standalone" : "Course",
                courseName: a.course?.title || "",
                topicName: a.topic?.topicName || "",
                completedAt: a.completedAt,
            }));

        // ==================== RECENTLY ADDED COURSES ====================
        const recentCourses = await Course.find({ isPublished: true })
            .populate("trainer", "name")
            .sort({ createdAt: -1 })
            .limit(5);

        // ==================== RECENTLY ADDED STANDALONE QUIZZES ====================
        const recentStandaloneQuizzes = await StandaloneQuiz.find({ isPublished: true })
            .sort({ createdAt: -1 })
            .limit(5)
            .select("title description difficulty totalMarks createdAt");

        // ==================== OVERALL STATISTICS ====================
        const totalQuizAttempts = allAttempts.length;
        const totalPassed = passedStandalone + passedCourse;
        const totalFailed = failedStandalone + failedCourse;
        const overallPassRate = totalQuizAttempts > 0
            ? Math.round((totalPassed / totalQuizAttempts) * 100)
            : 0;

        const avgScore = totalQuizAttempts > 0
            ? Math.round(allAttempts.reduce((sum, a) => sum + a.percentage, 0) / totalQuizAttempts)
            : 0;

        return res.status(200).json({
            success: true,
            data: {
                // Currently enrolled courses
                enrolledCourses: coursesWithProgress,

                // Quiz Statistics
                quizStats: {
                    standalone: {
                        total: totalStandaloneAttempts,
                        passed: passedStandalone,
                        failed: failedStandalone,
                        passRate: standalonePassRate,
                    },
                    course: {
                        total: totalCourseAttempts,
                        passed: passedCourse,
                        failed: failedCourse,
                        passRate: coursePassRate,
                    },
                    overall: {
                        total: totalQuizAttempts,
                        passed: totalPassed,
                        failed: totalFailed,
                        passRate: overallPassRate,
                        averageScore: avgScore,
                    },
                },

                // Charts
                chartData: {
                    scoreDistribution: scoreDistribution,
                    standalonePassFail: [
                        { name: "Passed", value: passedStandalone },
                        { name: "Failed", value: failedStandalone },
                    ],
                    coursePassFail: [
                        { name: "Passed", value: passedCourse },
                        { name: "Failed", value: failedCourse },
                    ],
                },

                // Recent Activity
                recentQuizzes: recentQuizzes,
                recentCourses: recentCourses,
                recentStandaloneQuizzes: recentStandaloneQuizzes,
            },
        });

    } catch (error) {
        console.error("Get student dashboard error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch dashboard data",
        });
    }
};

module.exports = {
    getStudentDashboard,
};