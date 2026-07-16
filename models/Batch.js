// models/Batch.js
const mongoose = require("mongoose");

const batchSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, default: "" },
    course: { type: String, required: true, trim: true },
    trainer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    schedule: {
        days: { type: [String], default: [] },
        time: { type: String, default: "" },
        duration: { type: Number, default: 0 },
    },
    maxStudents: { type: Number, default: 50 },
    students: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    status: {
        type: String,
        enum: ["upcoming", "active", "completed", "cancelled"],
        default: "upcoming",
    },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });



module.exports = mongoose.model("Batch", batchSchema);
