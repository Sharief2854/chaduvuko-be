const mongoose = require("mongoose");

const studentTopicProgressSchema = new mongoose.Schema(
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

        topic: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Topic",
            required: true,
        },

        status: {
            type: String,
            enum: [
                "locked",
                "unlocked",
                "completed",
            ],
            default: "locked",
        },

        videoCompleted: {
            type: Boolean,
            default: false,
        },

        quizzesCompleted: {
            type: Number,
            default: 0,
        },

        totalQuizzes: {
            type: Number,
            default: 0,
        },

        progress: {
            type: Number,
            default: 0,
            min: 0,
            max: 100,
        },

        lastAccessedAt: {
            type: Date,
            default: Date.now,
        },

        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// One record per student per topic
studentTopicProgressSchema.index(
    {
        student: 1,
        topic: 1,
    },
    {
        unique: true,
    }
);

module.exports = mongoose.model(
    "StudentTopicProgress",
    studentTopicProgressSchema
);