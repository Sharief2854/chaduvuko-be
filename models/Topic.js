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
            required: true,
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
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Topic", topicSchema);