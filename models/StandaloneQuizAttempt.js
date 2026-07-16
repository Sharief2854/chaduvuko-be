// models/StandaloneQuizAttempt.js
const mongoose = require("mongoose");

const standaloneQuizAttemptSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,  // ✅ This is required
        },

        quiz: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "StandaloneQuiz",
            required: true,  // ✅ This is required
        },

        attemptNo: {
            type: Number,
            default: 1,
        },

        score: {
            type: Number,
            default: 0,
        },

        totalMarks: {
            type: Number,
            required: true,
        },

        percentage: {
            type: Number,
            default: 0,
        },

        passed: {
            type: Boolean,
            default: false,
        },

        startedAt: {
            type: Date,
            default: Date.now,
        },

        completedAt: {
            type: Date,
        },

        timeTaken: {
            type: Number,
            default: 0,
        },

        answers: [
            {
                question: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "StandaloneQuizQuestion",
                    required: true,
                },

                selectedOption: {
                    type: Number,
                    default: null,
                },

                correctOption: {
                    type: Number,
                    required: true,
                },

                isCorrect: {
                    type: Boolean,
                    required: true,
                },

                marksAwarded: {
                    type: Number,
                    default: 0,
                },
            },
        ],
    },
    {
        timestamps: true,
    }
);

// Indexes
standaloneQuizAttemptSchema.index({ student: 1, quiz: 1 });
standaloneQuizAttemptSchema.index({ quiz: 1, createdAt: -1 });

module.exports = mongoose.model("StandaloneQuizAttempt", standaloneQuizAttemptSchema);