// models/Topic.js
const mongoose = require("mongoose");

const topicSchema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },

        // trainer: {
        //     type: mongoose.Schema.Types.ObjectId,
        //     ref: "User",
        //     required: true,
        // },

        topicName: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            default: "",
        },

        videoUrl: {
            type: String,
            default: "",
            required: false,
        },

        order: {
            type: Number,
            required: true,
            default: 1,
        },

        // NEW: Publish status
        isPublished: {
            type: Boolean,
            default: false,
        },

        publishedAt: {
            type: Date,
            default: null,
        },

        // NEW: Course Notes & Documentation
        notesContent: {
            type: String,
            default: "",
        },

        notesPdfUrl: {
            type: String,
            default: "",
        },

        googleDocsUrl: {
            type: String,
            default: "",
        },

        hasNotes: {
            type: Boolean,
            default: false,
        },

        codeExamples: [
            {
                title: { type: String, default: "Try It Yourself Example" },
                language: { type: String, default: "html" }, // html, javascript, css, python
                code: { type: String, default: "" },
                description: { type: String, default: "" },
            }
        ],
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Topic", topicSchema);