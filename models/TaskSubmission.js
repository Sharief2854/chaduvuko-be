const mongoose = require("mongoose");

const taskSubmissionSchema = new mongoose.Schema(
    {
        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            required: true,
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: false,
        },
        guestStudentName: {
            type: String,
            default: "",
        },
        guestBatchName: {
            type: String,
            default: "",
        },
        answers: [
            {
                label: {
                    type: String,
                    required: true,
                },
                value: {
                    type: String,
                    required: true,
                },
            },
        ],
        comments: {
            type: String,
            default: "",
        },
        marks: {
            type: Number,
            default: null,
        },
        status: {
            type: String,
            enum: ["submitted", "graded", "late"],
            default: "submitted",
        },
        isApproved: {
            type: Boolean,
            default: false,
        },
        submittedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("TaskSubmission", taskSubmissionSchema);
