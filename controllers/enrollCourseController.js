// controllers/enrollmentController.js
const Course = require("../models/Course");
const Topic = require("../models/Topic");
const Quiz = require("../models/Quiz");
const StudentCourse = require("../models/StudentCourse");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const User = require("../models/User");

/**
 * Enroll a student in a course
 * Only published topics are included in the enrollment
 */
const enrollCourse = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { accessCode } = req.body;

        // Get Course with accessCode
        const course = await Course.findById(courseId).select("+accessCode");

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        if (!course.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Course is not published",
            });
        }

        // Verify Batch access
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

        // Check if already enrolled
        const alreadyEnrolled = await StudentCourse.findOne({
            student: req.user.id,
            course: courseId,
        });

        if (alreadyEnrolled) {
            return res.status(400).json({
                success: false,
                message: "Already enrolled in this course",
            });
        }

        // Verify Access Code
        if (course.isCodeRequired && course.accessCode !== accessCode) {
            return res.status(400).json({
                success: false,
                message: "Invalid course code",
            });
        }

        // Get ONLY published topics
        const topics = await Topic.find({
            course: courseId,
            isPublished: true, // Only published topics
        }).sort({ order: 1 });

        if (topics.length === 0) {
            return res.status(400).json({
                success: false,
                message: "This course doesn't have any published topics yet. Please check back later.",
            });
        }

        // Create Student Course Enrollment
        const enrollment = await StudentCourse.create({
            student: req.user.id,
            course: courseId,
            currentTopic: topics[0]._id,
            totalTopics: topics.length,
            completedTopics: 0,
            progress: 0,
        });

        // Create Topic Progress for each published topic
        const topicProgress = [];

        for (let index = 0; index < topics.length; index++) {
            const topic = topics[index];

            // Count Published Quizzes for this topic
            const totalQuizzes = await Quiz.countDocuments({
                topic: topic._id,
                isPublished: true,
            });

            topicProgress.push({
                student: req.user.id,
                course: courseId,
                topic: topic._id,
                status: index === 0 ? "unlocked" : "locked", // First topic is unlocked
                videoCompleted: false,
                quizzesCompleted: 0,
                totalQuizzes: totalQuizzes,
                progress: 0,
                lastAccessedAt: new Date(),
            });
        }

        // Bulk insert all topic progress
        await StudentTopicProgress.insertMany(topicProgress);

        return res.status(201).json({
            success: true,
            message: "Enrollment successful",
            data: {
                enrollment: enrollment,
                topicsCount: topics.length,
                topics: topics.map(t => ({
                    _id: t._id,
                    topicName: t.topicName,
                    order: t.order,
                    status: t.order === 1 ? "unlocked" : "locked",
                })),
            },
        });

    } catch (error) {
        console.error("Enrollment error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to enroll in course",
        });
    }
};

module.exports = {
    enrollCourse,
};