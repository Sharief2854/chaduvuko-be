const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
        },

        description: {
            type: String,
            default: "",
        },

        trainer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        thumbnail: {
            type: String,
            default: "",
        },

        isPublished: {
            type: Boolean,
            default: false,
        },

        accessCode: {
            type: String,
            default: "",
            select: false
        },

        isCodeRequired: {
            type: Boolean,
            default: false,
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

module.exports = mongoose.model("Course", courseSchema);