    const mongoose = require("mongoose");

    const studentCourseSchema = new mongoose.Schema(
        {
            student: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true,
            },

            course: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Course",
                required: true,
            },

            enrolledAt: {
                type: Date,
                default: Date.now,
            },

            progress: {
                type: Number,
                default: 0,
                min: 0,
                max: 100,
            },

            completed: {
                type: Boolean,
                default: false,
            },

            completedAt: {
                type: Date,
                default: null,
            },

            // Current unlocked topic
            currentTopic: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Topic",
                default: null,
            },

            // Last completed topic
            lastCompletedTopic: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Topic",
                default: null,
            },

            totalTopics: {
                type: Number,
                default: 0,
            },

            completedTopics: {
                type: Number,
                default: 0,
            },
        },
        {
            timestamps: true,
        }
    );

    studentCourseSchema.index(
        {
            student: 1,
            course: 1,
        },
        {
            unique: true,
        }
    );

    module.exports = mongoose.model(
        "StudentCourse",
        studentCourseSchema
    );