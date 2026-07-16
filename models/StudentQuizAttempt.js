const mongoose = require("mongoose");

const studentQuizAttemptSchema = new mongoose.Schema(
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

        quiz: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Quiz",
            required: true,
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
            // in seconds
            type: Number,
            default: 0,
        },

        answers: [
            {
                question: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Question",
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

studentQuizAttemptSchema.index({
    student: 1,
    quiz: 1,
    attemptNo: 1,
});

module.exports = mongoose.model(
    "StudentQuizAttempt",
    studentQuizAttemptSchema
);
