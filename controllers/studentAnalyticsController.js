// controllers/studentAnalyticsController.js
const mongoose = require("mongoose");
const StudentCourse = require("../models/StudentCourse");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const Course = require("../models/Course");
const Topic = require("../models/Topic");
const Quiz = require("../models/Quiz");

/**
 * Get complete student analytics dashboard data
 */
const getStudentAnalytics = async (req, res) => {
    try {
        const studentId = req.user.id;

        // 1. Get all enrolled courses with progress
        const enrolledCourses = await StudentCourse.find({
            student: studentId,
        })
            .populate({
                path: "course",
                select: "title description thumbnail isPublished",
            })
            .populate({
                path: "currentTopic",
                select: "topicName order",
            })
            .populate({
                path: "lastCompletedTopic",
                select: "topicName order",
            })
            .sort({ enrolledAt: -1 });

        // 2. Get overall statistics
        const totalEnrolledCourses = enrolledCourses.length;
        const completedCourses = enrolledCourses.filter(c => c.completed === true).length;
        const inProgressCourses = enrolledCourses.filter(c => c.completed === false && c.progress > 0).length;
        const notStartedCourses = enrolledCourses.filter(c => c.progress === 0).length;

        const overallProgress = totalEnrolledCourses > 0
            ? Math.round(enrolledCourses.reduce((sum, c) => sum + c.progress, 0) / totalEnrolledCourses)
            : 0;

        // 3. Get topic progress for all topics
        const topicProgress = await StudentTopicProgress.find({
            student: studentId,
        })
            .populate({
                path: "topic",
                select: "topicName order",
            })
            .populate({
                path: "course",
                select: "title",
            });

        const totalTopics = topicProgress.length;
        const completedTopics = topicProgress.filter(t => t.status === "completed").length;
        const unlockedTopics = topicProgress.filter(t => t.status === "unlocked").length;
        const lockedTopics = topicProgress.filter(t => t.status === "locked").length;

        // 4. Get quiz performance
        const quizAttempts = await StudentQuizAttempt.find({
            student: studentId,
        })
            .populate({
                path: "quiz",
                select: "title passingMarks totalMarks",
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

        const totalQuizAttempts = quizAttempts.length;
        const passedQuizzes = quizAttempts.filter(q => q.passed === true).length;
        const failedQuizzes = quizAttempts.filter(q => q.passed === false).length;

        const averageScore = totalQuizAttempts > 0
            ? Math.round(quizAttempts.reduce((sum, q) => sum + q.percentage, 0) / totalQuizAttempts)
            : 0;

        const passRate = totalQuizAttempts > 0
            ? Math.round((passedQuizzes / totalQuizAttempts) * 100)
            : 0;

        // 5. Get recent quiz attempts (last 5)
        const recentAttempts = quizAttempts.slice(0, 5).map(attempt => ({
            id: attempt._id,
            quizTitle: attempt.quiz?.title || "Unknown Quiz",
            topicName: attempt.topic?.topicName || "Unknown Topic",
            courseName: attempt.course?.title || "Unknown Course",
            score: attempt.score,
            totalMarks: attempt.totalMarks,
            percentage: attempt.percentage,
            passed: attempt.passed,
            timeTaken: attempt.timeTaken,
            completedAt: attempt.completedAt,
            attemptNo: attempt.attemptNo,
        }));

        // 6. Get course-wise analytics
        const courseAnalytics = await Promise.all(
            enrolledCourses.map(async (enrollment) => {
                const courseTopics = await Topic.find({
                    course: enrollment.course._id,
                }).sort({ order: 1 });

                const topicProgressForCourse = await StudentTopicProgress.find({
                    student: studentId,
                    course: enrollment.course._id,
                });

                const completedTopicsForCourse = topicProgressForCourse.filter(
                    t => t.status === "completed"
                ).length;

                const quizAttemptsForCourse = await StudentQuizAttempt.find({
                    student: studentId,
                    course: enrollment.course._id,
                });

                const avgScoreForCourse = quizAttemptsForCourse.length > 0
                    ? Math.round(quizAttemptsForCourse.reduce((sum, q) => sum + q.percentage, 0) / quizAttemptsForCourse.length)
                    : 0;

                return {
                    courseId: enrollment.course._id,
                    courseTitle: enrollment.course.title,
                    courseThumbnail: enrollment.course.thumbnail,
                    enrolledAt: enrollment.enrolledAt,
                    progress: enrollment.progress,
                    completed: enrollment.completed,
                    completedAt: enrollment.completedAt,
                    totalTopics: enrollment.totalTopics,
                    completedTopics: completedTopicsForCourse,
                    currentTopic: enrollment.currentTopic?.topicName || null,
                    lastCompletedTopic: enrollment.lastCompletedTopic?.topicName || null,
                    avgQuizScore: avgScoreForCourse,
                    totalQuizAttempts: quizAttemptsForCourse.length,
                    passedQuizzes: quizAttemptsForCourse.filter(q => q.passed === true).length,
                };
            })
        );

        // 7. Get topic-wise performance
        const topicPerformance = await Promise.all(
            topicProgress.map(async (tp) => {
                const quizAttemptsForTopic = await StudentQuizAttempt.find({
                    student: studentId,
                    topic: tp.topic._id,
                });

                const avgScore = quizAttemptsForTopic.length > 0
                    ? Math.round(quizAttemptsForTopic.reduce((sum, q) => sum + q.percentage, 0) / quizAttemptsForTopic.length)
                    : 0;

                const latestAttempt = quizAttemptsForTopic.length > 0
                    ? quizAttemptsForTopic[quizAttemptsForTopic.length - 1]
                    : null;

                return {
                    topicId: tp.topic._id,
                    topicName: tp.topic.topicName,
                    courseName: tp.course?.title || "Unknown Course",
                    status: tp.status,
                    progress: tp.progress,
                    quizzesCompleted: tp.quizzesCompleted,
                    totalQuizzes: tp.totalQuizzes,
                    avgScore: avgScore,
                    latestAttemptScore: latestAttempt?.percentage || 0,
                    latestAttemptPassed: latestAttempt?.passed || false,
                    completedAt: tp.completedAt,
                };
            })
        );

        // 8. Get weekly activity (last 7 days)
        const weeklyActivity = await getWeeklyActivity(studentId);

        // 9. Get quiz performance distribution
        const performanceDistribution = getPerformanceDistribution(quizAttempts);

        // 10. Get recent completed topics
        const recentCompletedTopics = topicProgress
            .filter(t => t.status === "completed" && t.completedAt)
            .sort((a, b) => b.completedAt - a.completedAt)
            .slice(0, 5)
            .map(t => ({
                topicName: t.topic?.topicName || "Unknown Topic",
                courseName: t.course?.title || "Unknown Course",
                completedAt: t.completedAt,
            }));

        // Prepare response
        const response = {
            // Overview Stats
            overview: {
                totalCourses: totalEnrolledCourses,
                completedCourses,
                inProgressCourses,
                notStartedCourses,
                overallProgress,
                totalTopics,
                completedTopics,
                unlockedTopics,
                lockedTopics,
                totalQuizAttempts,
                passedQuizzes,
                failedQuizzes,
                averageScore,
                passRate,
            },

            // Course-wise Analytics
            courseAnalytics,

            // Topic-wise Performance
            topicPerformance,

            // Recent Activity
            recentAttempts,
            recentCompletedTopics,

            // Weekly Activity
            weeklyActivity,

            // Performance Distribution
            performanceDistribution,
        };

        return res.status(200).json({
            success: true,
            data: response,
        });

    } catch (error) {
        console.error("Error fetching student analytics:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch analytics",
        });
    }
};

/**
 * Get weekly activity for the student
 */
const getWeeklyActivity = async (studentId) => {
    try {
        const today = new Date();
        const weekDays = [];
        const activityData = [];

        // Get last 7 days
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);

            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            weekDays.push(dayName);

            // Count quiz attempts on this day
            const attempts = await StudentQuizAttempt.countDocuments({
                student: studentId,
                createdAt: {
                    $gte: date,
                    $lt: nextDate,
                },
            });

            // Count topics completed on this day
            const topicsCompleted = await StudentTopicProgress.countDocuments({
                student: studentId,
                status: "completed",
                completedAt: {
                    $gte: date,
                    $lt: nextDate,
                },
            });

            activityData.push({
                day: dayName,
                date: date.toISOString().split('T')[0],
                quizAttempts: attempts,
                topicsCompleted: topicsCompleted,
                totalActivity: attempts + topicsCompleted,
            });
        }

        return {
            labels: weekDays,
            data: activityData,
        };
    } catch (error) {
        console.error("Error getting weekly activity:", error);
        return { labels: [], data: [] };
    }
};

/**
 * Get performance distribution (quiz scores distribution)
 */
const getPerformanceDistribution = (quizAttempts) => {
    if (quizAttempts.length === 0) {
        return {
            labels: ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'],
            data: [0, 0, 0, 0, 0],
        };
    }

    const distribution = [0, 0, 0, 0, 0]; // 0-20, 21-40, 41-60, 61-80, 81-100

    quizAttempts.forEach(attempt => {
        const percentage = attempt.percentage || 0;
        if (percentage <= 20) distribution[0]++;
        else if (percentage <= 40) distribution[1]++;
        else if (percentage <= 60) distribution[2]++;
        else if (percentage <= 80) distribution[3]++;
        else distribution[4]++;
    });

    return {
        labels: ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'],
        data: distribution,
    };
};

/**
 * Get detailed course progress for a specific course
 */
const getCourseProgress = async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        const enrollment = await StudentCourse.findOne({
            student: studentId,
            course: courseId,
        })
            .populate({
                path: "course",
                select: "title description thumbnail trainer",
            })
            .populate({
                path: "currentTopic",
                select: "topicName order",
            })
            .populate({
                path: "lastCompletedTopic",
                select: "topicName order",
            });

        if (!enrollment) {
            return res.status(404).json({
                success: false,
                message: "Course not found or not enrolled",
            });
        }

        // Get all topics for this course with progress
        const topics = await Topic.find({ course: courseId }).sort({ order: 1 });

        const topicProgress = await StudentTopicProgress.find({
            student: studentId,
            course: courseId,
        })
            .populate({
                path: "topic",
                select: "topicName order videoUrl",
            });

        const topicDetails = topics.map(topic => {
            const progress = topicProgress.find(
                tp => tp.topic._id.toString() === topic._id.toString()
            );

            return {
                topicId: topic._id,
                topicName: topic.topicName,
                order: topic.order,
                status: progress?.status || "locked",
                progress: progress?.progress || 0,
                quizzesCompleted: progress?.quizzesCompleted || 0,
                totalQuizzes: progress?.totalQuizzes || 0,
                videoCompleted: progress?.videoCompleted || false,
                completedAt: progress?.completedAt || null,
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                enrollment: {
                    progress: enrollment.progress,
                    completed: enrollment.completed,
                    completedAt: enrollment.completedAt,
                    enrolledAt: enrollment.enrolledAt,
                    totalTopics: enrollment.totalTopics,
                    completedTopics: enrollment.completedTopics,
                    currentTopic: enrollment.currentTopic,
                    lastCompletedTopic: enrollment.lastCompletedTopic,
                },
                course: enrollment.course,
                topics: topicDetails,
            },
        });
    } catch (error) {
        console.error("Error fetching course progress:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch course progress",
        });
    }
};

/**
 * Get quiz performance analytics
 */
const getQuizPerformance = async (req, res) => {
    try {
        const studentId = req.user.id;

        const quizAttempts = await StudentQuizAttempt.find({
            student: studentId,
        })
            .populate({
                path: "quiz",
                select: "title passingMarks totalMarks",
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

        const totalAttempts = quizAttempts.length;

        // Best and worst performance
        let bestScore = 0;
        let worstScore = 100;
        let bestAttempt = null;
        let worstAttempt = null;

        quizAttempts.forEach(attempt => {
            if (attempt.percentage > bestScore) {
                bestScore = attempt.percentage;
                bestAttempt = attempt;
            }
            if (attempt.percentage < worstScore) {
                worstScore = attempt.percentage;
                worstAttempt = attempt;
            }
        });

        // Topic-wise performance
        const topicPerformance = {};
        quizAttempts.forEach(attempt => {
            const topicName = attempt.topic?.topicName || "Unknown";
            if (!topicPerformance[topicName]) {
                topicPerformance[topicName] = {
                    attempts: 0,
                    totalScore: 0,
                    passed: 0,
                    failed: 0,
                };
            }
            topicPerformance[topicName].attempts++;
            topicPerformance[topicName].totalScore += attempt.percentage || 0;
            if (attempt.passed) {
                topicPerformance[topicName].passed++;
            } else {
                topicPerformance[topicName].failed++;
            }
        });

        // Calculate averages
        Object.keys(topicPerformance).forEach(key => {
            const data = topicPerformance[key];
            data.averageScore = Math.round(data.totalScore / data.attempts);
            data.passRate = Math.round((data.passed / data.attempts) * 100);
        });

        // Recent trend (last 5 attempts)
        const recentTrend = quizAttempts.slice(0, 10).map(attempt => ({
            quizTitle: attempt.quiz?.title || "Unknown Quiz",
            score: attempt.score,
            totalMarks: attempt.totalMarks,
            percentage: attempt.percentage,
            passed: attempt.passed,
            completedAt: attempt.completedAt,
        }));

        return res.status(200).json({
            success: true,
            data: {
                totalAttempts,
                averageScore: totalAttempts > 0
                    ? Math.round(quizAttempts.reduce((sum, q) => sum + q.percentage, 0) / totalAttempts)
                    : 0,
                passRate: totalAttempts > 0
                    ? Math.round((quizAttempts.filter(q => q.passed).length / totalAttempts) * 100)
                    : 0,
                bestPerformance: bestAttempt ? {
                    score: bestAttempt.score,
                    totalMarks: bestAttempt.totalMarks,
                    percentage: bestAttempt.percentage,
                    quizTitle: bestAttempt.quiz?.title || "Unknown Quiz",
                    completedAt: bestAttempt.completedAt,
                } : null,
                worstPerformance: worstAttempt ? {
                    score: worstAttempt.score,
                    totalMarks: worstAttempt.totalMarks,
                    percentage: worstAttempt.percentage,
                    quizTitle: worstAttempt.quiz?.title || "Unknown Quiz",
                    completedAt: worstAttempt.completedAt,
                } : null,
                topicPerformance: topicPerformance,
                recentTrend: recentTrend,
            },
        });
    } catch (error) {
        console.error("Error fetching quiz performance:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch quiz performance",
        });
    }
};

module.exports = {
    getStudentAnalytics,
    getCourseProgress,
    getQuizPerformance,
};