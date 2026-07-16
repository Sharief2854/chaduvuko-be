// models/StandaloneQuiz.js
const mongoose = require("mongoose");

const standaloneQuizSchema = new mongoose.Schema(
    {
        // Basic Info
        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            default: "",
        },

        // Quiz Settings
        passingMarks: {
            type: Number,
            required: true,
            default: 50,
            min: 0,
        },

        totalMarks: {
            type: Number,
            required: true,
            default: 100,
            min: 1,
        },

        timeLimit: {
            type: Number,
            default: 0, // Minutes (0 = No Time Limit)
            min: 0,
        },

        maxAttempts: {
            type: Number,
            default: 1,
            min: 1,
            max: 10,
        },

        // Access Control - Default null, only set when published
        accessCode: {
            type: String,
            // default: null, // Explicitly null by default
            // unique: true,
            // sparse: true,  // ✅ This allows multiple nulls
        },

        isCodeRequired: {
            type: Boolean,
            default: false,
        },

        // Status
        isPublished: {
            type: Boolean,
            default: false,
        },

        publishedAt: {
            type: Date,
            default: null,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Track attempts
        totalAttempts: {
            type: Number,
            default: 0,
        },

        averageScore: {
            type: Number,
            default: 0,
        },

        // For organization
        category: {
            type: String,
            default: "",
        },

        tags: [{
            type: String,
            trim: true,
        }],

        difficulty: {
            type: String,
            enum: ["beginner", "intermediate", "advanced"],
            default: "intermediate",
        },

        image: {
            type: String,
            default: "",
        },
        batches: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Batch",
            },
        ],
    },
    {
        timestamps: true,
    }
);




module.exports = mongoose.model("StandaloneQuiz", standaloneQuizSchema);