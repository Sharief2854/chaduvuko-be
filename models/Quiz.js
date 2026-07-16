const mongoose = require("mongoose");

const quizSchema = new mongoose.Schema(
    {
        topic: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Topic",
            required: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            default: "",
        },

        passingMarks: {
            type: Number,
            default: 50,
            min: 0,
        },

        totalMarks: {
            type: Number,
            default: 100,
            min: 1,
        },

        timeLimit: {
            type: Number,
            default: 0, // Minutes (0 = No Time Limit)
            min: 0,
        },

        order: {
            type: Number,
            default: 1,
        },

        isMandatory: {
            type: Boolean,
            default: true,
        },

        isPublished: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Quiz", quizSchema);