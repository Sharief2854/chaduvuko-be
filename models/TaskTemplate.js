const mongoose = require("mongoose");

const taskTemplateSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        trainer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        fields: [
            {
                label: {
                    type: String,
                    required: true,
                    trim: true,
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
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("TaskTemplate", taskTemplateSchema);
