// models/StandaloneQuizQuestion.js
const mongoose = require("mongoose");

const standaloneQuizQuestionSchema = new mongoose.Schema(
    {
        quiz: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "StandaloneQuiz",
            required: true,
        },

        question: {
            type: String,
            required: true,
            trim: true,
        },

        options: [{
            type: String,
            required: true,
        }],

        correctAnswer: {
            type: Number,
            required: true,
            min: 0,
        },

        explanation: {
            type: String,
            default: "",
        },

        marks: {
            type: Number,
            default: 1,
            min: 1,
        },

        order: {
            type: Number,
            default: 1,
        },

        image: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

// Indexes
standaloneQuizQuestionSchema.index({ quiz: 1 });

module.exports = mongoose.model("StandaloneQuizQuestion", standaloneQuizQuestionSchema);