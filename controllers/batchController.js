// controllers/batchController.js
const Batch = require("../models/Batch");
const User = require("../models/User");

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateCode = (name) => {
    const slug = name
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, "")
        .trim()
        .split(/\s+/)
        .join("-");
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${slug}-${rand}`;
};

// ─── TRAINER: Create Batch ────────────────────────────────────────────────────
const createBatch = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const {
            name, code, description, course,
            startDate, endDate, schedule, maxStudents,
        } = req.body;

        if (!name || !course || !startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: "name, course, startDate and endDate are required",
            });
        }

        if (new Date(startDate) >= new Date(endDate)) {
            return res.status(400).json({
                success: false,
                message: "endDate must be after startDate",
            });
        }

        const batchCode = (code || generateCode(name)).toUpperCase();

        const existing = await Batch.findOne({ code: batchCode });
        if (existing) {
            return res.status(400).json({
                success: false,
                message: "A batch with this code already exists",
            });
        }

        const batch = await Batch.create({
            name,
            code: batchCode,
            description,
            course,
            trainer: trainerId,
            startDate,
            endDate,
            schedule: schedule || {},
            maxStudents: maxStudents || 50,
        });

        await batch.populate("trainer", "name email");

        return res.status(201).json({
            success: true,
            message: "Batch created successfully",
            data: batch,
        });
    } catch (error) {
        console.error("createBatch error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Get All Own Batches ─────────────────────────────────────────────
const getTrainerBatches = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const { status } = req.query;

        const filter = { trainer: trainerId };
        if (status) filter.status = status;

        const batches = await Batch.find(filter)
            .populate("trainer", "name email")
            .sort({ createdAt: -1 });

        // Attach student count
        const data = batches.map((b) => ({
            ...b.toObject(),
            studentCount: b.students.length,
        }));

        return res.status(200).json({ success: true, data });
    } catch (error) {
        console.error("getTrainerBatches error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Get Single Batch With Students ──────────────────────────────────
const getBatchById = async (req, res) => {
    try {
        const { id } = req.params;
        const trainerId = req.user.id;

        const batch = await Batch.findOne({ _id: id, trainer: trainerId })
            .populate("trainer", "name email")
            .populate("students", "name email avatar isActive createdAt");

        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        return res.status(200).json({ success: true, data: batch });
    } catch (error) {
        console.error("getBatchById error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Update Batch ────────────────────────────────────────────────────
const updateBatch = async (req, res) => {
    try {
        const { id } = req.params;
        const trainerId = req.user.id;
        const updates = req.body;

        const batch = await Batch.findOne({ _id: id, trainer: trainerId });
        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        if (updates.startDate && updates.endDate) {
            if (new Date(updates.startDate) >= new Date(updates.endDate)) {
                return res.status(400).json({
                    success: false,
                    message: "endDate must be after startDate",
                });
            }
        }

        // Prevent code duplication if code is being changed
        if (updates.code && updates.code.toUpperCase() !== batch.code) {
            const existing = await Batch.findOne({ code: updates.code.toUpperCase() });
            if (existing) {
                return res.status(400).json({
                    success: false,
                    message: "A batch with this code already exists",
                });
            }
            updates.code = updates.code.toUpperCase();
        }

        const allowed = ["name", "code", "description", "course", "startDate",
            "endDate", "schedule", "maxStudents", "status", "isActive"];
        allowed.forEach((key) => {
            if (updates[key] !== undefined) batch[key] = updates[key];
        });

        await batch.save();
        await batch.populate("trainer", "name email");

        return res.status(200).json({
            success: true,
            message: "Batch updated successfully",
            data: batch,
        });
    } catch (error) {
        console.error("updateBatch error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Delete Batch ────────────────────────────────────────────────────
const deleteBatch = async (req, res) => {
    try {
        const { id } = req.params;
        const trainerId = req.user.id;

        const batch = await Batch.findOne({ _id: id, trainer: trainerId });
        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        if (batch.students.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete: ${batch.students.length} student(s) enrolled in this batch`,
            });
        }

        await Batch.deleteOne({ _id: id });

        return res.status(200).json({ success: true, message: "Batch deleted successfully" });
    } catch (error) {
        console.error("deleteBatch error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── PUBLIC: List Active Batches (for registration) ───────────────────────────
const getPublicBatches = async (req, res) => {
    try {
        const batches = await Batch.find({ isActive: true, status: { $in: ["upcoming", "active"] } })
            .populate("trainer", "name email")
            .select("-students")
            .sort({ startDate: 1 });

        return res.status(200).json({ success: true, data: batches });
    } catch (error) {
        console.error("getPublicBatches error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Get Batch Students ──────────────────────────────────────────────
const getBatchStudents = async (req, res) => {
    try {
        const { id } = req.params;
        const trainerId = req.user.id;

        const batch = await Batch.findOne({ _id: id, trainer: trainerId })
            .populate("students", "name email avatar isActive createdAt");

        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        return res.status(200).json({
            success: true,
            data: {
                batch: { _id: batch._id, name: batch.name, code: batch.code },
                students: batch.students,
                totalStudents: batch.students.length,
            },
        });
    } catch (error) {
        console.error("getBatchStudents error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─── TRAINER: Remove Student from Batch ──────────────────────────────────────
const removeStudentFromBatch = async (req, res) => {
    try {
        const { id, studentId } = req.params;
        const trainerId = req.user.id;

        const batch = await Batch.findOne({ _id: id, trainer: trainerId });
        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        batch.students = batch.students.filter((s) => s.toString() !== studentId);
        await batch.save();

        // Also clear from student user record
        await User.findByIdAndUpdate(studentId, { $unset: { batch: 1 } });

        return res.status(200).json({ success: true, message: "Student removed from batch" });
    } catch (error) {
        console.error("removeStudentFromBatch error:", error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

module.exports = {
    createBatch,
    getTrainerBatches,
    getBatchById,
    updateBatch,
    deleteBatch,
    getPublicBatches,
    getBatchStudents,
    removeStudentFromBatch,
};
