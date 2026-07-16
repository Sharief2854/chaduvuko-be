const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            default: "",
        },
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            required: true,
        },
        trainer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        dueDate: {
            type: Date,
            required: true,
        },
        maxMarks: {
            type: Number,
            default: 100,
        },
        fields: [
            {
                label: {
                    type: String,
                    required: true,
                },
                type: {
                    type: String,
                    enum: ["text", "url", "textarea"],
                    default: "url",
                },
                required: {
                    type: Boolean,
                    default: true,
                },
            },
        ],
        images: [
            {
                type: String,
            },
        ],
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Task", taskSchema);
