// controllers/topicController.js
const Topic = require("../models/Topic");
const Course = require("../models/Course");
const Quiz = require("../models/Quiz");
const StudentCourse = require("../models/StudentCourse");
const StudentTopicProgress = require("../models/StudentTopicProgress");

/**
 * Create a topic (without syncing to students)
 */
const createTopic = async (req, res) => {
    try {
        const {
            course,
            topicName,
            description,
            videoUrl,
            order,
            notesContent,
            notesPdfUrl,
            googleDocsUrl,
            codeExamples,
        } = req.body;

        const existingCourse = await Course.findOne({
            _id: course,
            trainer: req.user.id,
        });

        if (!existingCourse) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        // Check if topic with same order already exists
        const existingTopic = await Topic.findOne({
            course: course,
            order: order,
        });

        if (existingTopic) {
            return res.status(400).json({
                success: false,
                message: `Topic with order ${order} already exists in this course`,
            });
        }

        const topic = await Topic.create({
            course,
            topicName,
            description,
            videoUrl: videoUrl || "",
            order,
            isPublished: false, // Default to unpublished
            notesContent: notesContent || "",
            notesPdfUrl: notesPdfUrl || "",
            googleDocsUrl: googleDocsUrl || "",
            hasNotes: Boolean((notesContent && notesContent.trim().length > 0) || (googleDocsUrl && googleDocsUrl.trim().length > 0)),
            codeExamples: codeExamples || [],
        });

        return res.status(201).json({
            success: true,
            message: "Topic created successfully. Publish it to make it available to students.",
            topic,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get all topics for a course (trainer view - shows all topics)
 */
const getTopicsByCourse = async (req, res) => {
    try {
        const { courseId } = req.params;

        const course = await Course.findOne({
            _id: courseId,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        const topics = await Topic.find({
            course: courseId,
        }).sort({ order: 1 });

        return res.status(200).json({
            success: true,
            count: topics.length,
            topics,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get only published topics for students
 */
const getPublishedTopicsByCourse = async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        // Check if student is enrolled
        const enrollment = await StudentCourse.findOne({
            student: studentId,
            course: courseId,
        });

        if (!enrollment) {
            return res.status(403).json({
                success: false,
                message: "You are not enrolled in this course",
            });
        }

        // Get only published topics
        const topics = await Topic.find({
            course: courseId,
            isPublished: true,
        }).sort({ order: 1 });

        // Get progress for each topic
        const topicsWithProgress = await Promise.all(
            topics.map(async (topic) => {
                const progress = await StudentTopicProgress.findOne({
                    student: studentId,
                    topic: topic._id,
                });

                return {
                    ...topic.toObject(),
                    progress: progress || {
                        status: "locked",
                        progress: 0,
                        quizzesCompleted: 0,
                        totalQuizzes: 0,
                        videoCompleted: false,
                    },
                };
            })
        );

        return res.status(200).json({
            success: true,
            count: topicsWithProgress.length,
            topics: topicsWithProgress,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get a single topic by ID
 */
const getTopicById = async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        return res.status(200).json({
            success: true,
            topic,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Update a topic
 */
const updateTopic = async (req, res) => {
    try {
        const {
            topicName,
            description,
            videoUrl,
            order,
            notesContent,
            notesPdfUrl,
            googleDocsUrl,
            codeExamples,
        } = req.body;

        // Check if topic exists and belongs to trainer's course
        const topic = await Topic.findOne({
            _id: req.params.id,
        });

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        // Verify trainer owns the course
        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to update this topic",
            });
        }

        // Check if new order conflicts with existing topics
        if (order && order !== topic.order) {
            const existingTopic = await Topic.findOne({
                course: topic.course,
                order: order,
                _id: { $ne: req.params.id },
            });

            if (existingTopic) {
                return res.status(400).json({
                    success: false,
                    message: `Topic with order ${order} already exists in this course`,
                });
            }
        }

        topic.topicName = topicName || topic.topicName;
        topic.description = description !== undefined ? description : topic.description;
        topic.videoUrl = videoUrl !== undefined ? videoUrl : topic.videoUrl;
        topic.order = order || topic.order;

        if (notesContent !== undefined) {
            topic.notesContent = notesContent;
        }
        if (notesPdfUrl !== undefined) {
            topic.notesPdfUrl = notesPdfUrl;
        }
        if (googleDocsUrl !== undefined) {
            topic.googleDocsUrl = googleDocsUrl;
        }
        topic.hasNotes = Boolean(
            (topic.notesContent && topic.notesContent.trim().length > 0) ||
            (topic.googleDocsUrl && topic.googleDocsUrl.trim().length > 0)
        );
        if (codeExamples !== undefined) {
            topic.codeExamples = codeExamples;
        }

        await topic.save();

        return res.status(200).json({
            success: true,
            message: "Topic updated successfully",
            topic,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Delete a topic
 */
const deleteTopic = async (req, res) => {
    try {
        const topic = await Topic.findOne({
            _id: req.params.id,
        });

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        // Verify trainer owns the course
        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to delete this topic",
            });
        }

        // Delete all quizzes associated with this topic
        await Quiz.deleteMany({ topic: req.params.id });

        // Delete all student progress for this topic
        await StudentTopicProgress.deleteMany({ topic: req.params.id });

        // Delete the topic
        await Topic.findByIdAndDelete(req.params.id);

        // Update StudentCourse totalTopics count
        const totalTopics = await Topic.countDocuments({
            course: topic.course,
            isPublished: true,
        });

        await StudentCourse.updateMany(
            { course: topic.course },
            { totalTopics: totalTopics }
        );

        return res.status(200).json({
            success: true,
            message: "Topic deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Publish a topic - sync with enrolled students
 */
const publishTopic = async (req, res) => {
    try {
        const { topicId } = req.params;

        const topic = await Topic.findById(topicId);

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        // Verify trainer owns the course
        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to publish this topic",
            });
        }

        if (topic.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Topic is already published",
            });
        }

        // Check if topic has quizzes
        const quizCount = await Quiz.countDocuments({ topic: topicId });
        if (quizCount === 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot publish topic without quizzes. Please add at least one quiz.",
            });
        }

        // Update topic to published
        topic.isPublished = true;
        topic.publishedAt = new Date();
        await topic.save();

        // ----- SYNC WITH ENROLLED STUDENTS -----
        const courseId = topic.course;

        // Get all students enrolled in this course
        const enrolledStudents = await StudentCourse.find({
            course: courseId,
        }).select("student");

        let syncResult = { students: 0, progressCreated: 0 };

        if (enrolledStudents.length > 0) {
            syncResult.students = enrolledStudents.length;

            // Get total quizzes for this topic
            const totalQuizzes = await Quiz.countDocuments({ topic: topicId });

            // Get all topics in the course ordered by order
            const allTopics = await Topic.find({ course: courseId })
                .sort({ order: 1 })
                .select("_id order");

            // Find the index of this topic
            const topicIndex = allTopics.findIndex(t => t._id.toString() === topicId.toString());

            // Prepare progress data for each student
            const topicProgressData = [];

            for (const enrollment of enrolledStudents) {
                // Check if progress already exists
                const existingProgress = await StudentTopicProgress.findOne({
                    student: enrollment.student,
                    topic: topicId,
                });

                if (!existingProgress) {
                    let status = "locked";

                    // If it's the first topic, unlock it
                    if (topicIndex === 0) {
                        status = "unlocked";
                    } else {
                        // Check if previous topic is completed by this student
                        const previousTopic = allTopics[topicIndex - 1];
                        if (previousTopic) {
                            const previousProgress = await StudentTopicProgress.findOne({
                                student: enrollment.student,
                                topic: previousTopic._id,
                            });

                            if (previousProgress && previousProgress.status === "completed") {
                                status = "unlocked";
                            }
                        }
                    }

                    topicProgressData.push({
                        student: enrollment.student,
                        course: courseId,
                        topic: topicId,
                        status: status,
                        videoCompleted: false,
                        quizzesCompleted: 0,
                        totalQuizzes: totalQuizzes,
                        progress: 0,
                        lastAccessedAt: new Date(),
                    });
                }
            }

            // Bulk insert all topic progress
            if (topicProgressData.length > 0) {
                await StudentTopicProgress.insertMany(topicProgressData);
                syncResult.progressCreated = topicProgressData.length;
            }

            // Update StudentCourse totalTopics count
            const totalTopics = await Topic.countDocuments({
                course: courseId,
                isPublished: true,
            });

            await StudentCourse.updateMany(
                { course: courseId },
                { totalTopics: totalTopics }
            );
        }

        const updatedTopic = await Topic.findById(topicId);

        return res.status(200).json({
            success: true,
            message: "Topic published successfully and synced with enrolled students",
            data: {
                topic: updatedTopic,
                syncResult: syncResult,
            },
        });

    } catch (error) {
        console.error("Publish topic error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to publish topic",
        });
    }
};

/**
 * Unpublish a topic - remove from all students
 */
const unpublishTopic = async (req, res) => {
    try {
        const { topicId } = req.params;

        const topic = await Topic.findById(topicId);

        if (!topic) {
            return res.status(404).json({
                success: false,
                message: "Topic not found",
            });
        }

        // Verify trainer owns the course
        const course = await Course.findOne({
            _id: topic.course,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to unpublish this topic",
            });
        }

        if (!topic.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Topic is already unpublished",
            });
        }

        // Update topic to unpublished
        topic.isPublished = false;
        topic.publishedAt = null;
        await topic.save();

        // Delete StudentTopicProgress for this topic
        await StudentTopicProgress.deleteMany({ topic: topicId });

        // Update StudentCourse totalTopics count
        const courseId = topic.course;
        const totalTopics = await Topic.countDocuments({
            course: courseId,
            isPublished: true,
        });

        await StudentCourse.updateMany(
            { course: courseId },
            { totalTopics: totalTopics }
        );

        return res.status(200).json({
            success: true,
            message: "Topic unpublished successfully. Removed from all students.",
            data: topic,
        });

    } catch (error) {
        console.error("Unpublish topic error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to unpublish topic",
        });
    }
};

/**
 * Bulk upload topics (without syncing)
 */
const bulkUploadTopics = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { topics } = req.body;

        if (!topics || !Array.isArray(topics) || topics.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide an array of topics",
            });
        }

        const course = await Course.findOne({
            _id: courseId,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        // Get existing orders
        const existingTopics = await Topic.find({ course: courseId }).select("order");
        const existingOrderSet = new Set(existingTopics.map(t => t.order));

        // Validate and prepare data
        const topicsToInsert = [];
        const errors = [];
        const fileOrderSet = new Set();

        for (let i = 0; i < topics.length; i++) {
            const topic = topics[i];
            const rowNumber = i + 2;

            if (!topic.topicName || !topic.topicName.trim()) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName || "N/A",
                    error: "Topic name is required",
                });
                continue;
            }

            if (!topic.videoUrl || !topic.videoUrl.trim()) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName || "N/A",
                    error: "Video URL is required",
                });
                continue;
            }

            if (!topic.order) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName || "N/A",
                    error: "Order is required",
                });
                continue;
            }

            const orderNum = Number(topic.order);

            if (isNaN(orderNum) || orderNum < 1) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName,
                    error: "Order must be a positive number",
                });
                continue;
            }

            if (fileOrderSet.has(orderNum)) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName,
                    error: `Duplicate order number ${orderNum} within the file`,
                });
                continue;
            }

            if (existingOrderSet.has(orderNum)) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName,
                    error: `Order ${orderNum} already exists in the course`,
                });
                continue;
            }

            try {
                new URL(topic.videoUrl.trim());
            } catch (urlError) {
                errors.push({
                    row: rowNumber,
                    topicName: topic.topicName,
                    error: "Invalid video URL format",
                });
                continue;
            }

            fileOrderSet.add(orderNum);
            existingOrderSet.add(orderNum);

            topicsToInsert.push({
                course: courseId,
                topicName: topic.topicName.trim(),
                description: topic.description ? topic.description.trim() : "",
                videoUrl: topic.videoUrl.trim(),
                order: orderNum,
                isPublished: false,
            });
        }

        if (errors.length > 0 && topicsToInsert.length === 0) {
            return res.status(400).json({
                success: false,
                message: `Validation failed for ${errors.length} row(s). No valid topics to upload.`,
                data: {
                    total: topics.length,
                    insertedCount: 0,
                    errorCount: errors.length,
                    errors: errors,
                },
            });
        }

        let insertedTopics = [];
        let insertErrors = [];

        if (topicsToInsert.length > 0) {
            try {
                insertedTopics = await Topic.insertMany(topicsToInsert, {
                    ordered: false,
                });
            } catch (insertError) {
                if (insertError.writeErrors) {
                    insertErrors = insertError.writeErrors.map(err => ({
                        row: err.index + 2,
                        topicName: topicsToInsert[err.index]?.topicName || "Unknown",
                        error: err.errmsg,
                    }));
                } else {
                    throw insertError;
                }
            }
        }

        const updatedTopics = await Topic.find({ course: courseId }).sort({ order: 1 });

        return res.status(201).json({
            success: true,
            message: `Upload complete: ${insertedTopics.length} topics created. Publish them to make available to students.`,
            data: {
                total: topics.length,
                insertedCount: insertedTopics.length,
                errorCount: errors.length + insertErrors.length,
                errors: [...errors, ...insertErrors],
                topics: updatedTopics,
            },
        });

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
            message: error.message || "Failed to upload topics",
        });
    }
};

const reorderTopics = async (req, res) => {
    try {
        const { courseId, topicOrders } = req.body;
        if (!Array.isArray(topicOrders)) {
            return res.status(400).json({ success: false, message: "topicOrders must be an array" });
        }

        const bulkOps = topicOrders.map((item) => ({
            updateOne: {
                filter: { _id: item.topicId, course: courseId },
                update: { order: item.order }
            }
        }));

        await Topic.bulkWrite(bulkOps);

        const topics = await Topic.find({ course: courseId }).sort({ order: 1 });

        return res.json({
            success: true,
            message: "Topics reordered successfully",
            topics
        });
    } catch (error) {
        console.error("Reorder topics error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to reorder topics"
        });
    }
};

module.exports = {
    createTopic,
    getTopicsByCourse,
    getPublishedTopicsByCourse,
    getTopicById,
    updateTopic,
    deleteTopic,
    publishTopic,
    unpublishTopic,
    bulkUploadTopics,
    reorderTopics,
};