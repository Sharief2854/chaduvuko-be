const TaskTemplate = require("../models/TaskTemplate");
const Task = require("../models/Task");
const TaskSubmission = require("../models/TaskSubmission");
const User = require("../models/User");
const Batch = require("../models/Batch");
const xlsx = require("xlsx");
const fs = require("fs");
const axios = require("axios");

// ==================== TEMPLATE CONTROLLERS ====================

// POST /api/trainer/task-templates
const createTaskTemplate = async (req, res) => {
    try {
        const { name, fields } = req.body;
        if (!name || !fields || !fields.length) {
            return res.status(400).json({ success: false, message: "Template name and fields are required" });
        }

        const template = await TaskTemplate.create({
            name,
            fields,
            trainer: req.user.id
        });

        return res.status(201).json({ success: true, message: "Template created successfully", data: template });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// GET /api/trainer/task-templates
const getTaskTemplates = async (req, res) => {
    try {
        const templates = await TaskTemplate.find({ trainer: req.user.id }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, data: templates });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE /api/trainer/task-templates/:id
const deleteTaskTemplate = async (req, res) => {
    try {
        const template = await TaskTemplate.findOneAndDelete({ _id: req.params.id, trainer: req.user.id });
        if (!template) {
            return res.status(404).json({ success: false, message: "Template not found" });
        }
        return res.status(200).json({ success: true, message: "Template deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};


// ==================== TASK CRUD CONTROLLERS ====================

// POST /api/trainer/tasks
const createTask = async (req, res) => {
    try {
        const { title, description, batch, dueDate, maxMarks } = req.body;
        
        let fieldsArray = [];
        if (req.body.fields) {
            try {
                fieldsArray = typeof req.body.fields === "string" ? JSON.parse(req.body.fields) : req.body.fields;
            } catch (e) {
                fieldsArray = req.body.fields;
            }
        }

        if (!title || !batch || !dueDate || !fieldsArray || !fieldsArray.length) {
            return res.status(400).json({ success: false, message: "Required fields are missing" });
        }

        let images = [];
        if (req.files && req.files.length > 0) {
            images = req.files.map(file => `/uploads/${file.filename}`);
        }

        const task = await Task.create({
            title,
            description: description || "",
            batch,
            dueDate,
            maxMarks: maxMarks || 100,
            fields: fieldsArray,
            images,
            trainer: req.user.id
        });

        return res.status(201).json({ success: true, message: "Task assigned successfully", data: task });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// GET /api/trainer/tasks
const getTrainerTasks = async (req, res) => {
    try {
        const tasks = await Task.find({ trainer: req.user.id })
            .populate("batch", "name code")
            .sort({ createdAt: -1 });
        return res.status(200).json({ success: true, data: tasks });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE /api/trainer/tasks/:id
const deleteTask = async (req, res) => {
    try {
        const task = await Task.findOneAndDelete({ _id: req.params.id, trainer: req.user.id });
        if (!task) {
            return res.status(404).json({ success: false, message: "Task not found" });
        }
        
        // Delete image files if they exist
        const fs = require("fs");
        const path = require("path");
        if (task.images && task.images.length > 0) {
            task.images.forEach(img => {
                const imgPath = path.join(__dirname, "..", img.replace(/^\/+/, ""));
                if (fs.existsSync(imgPath)) {
                    try {
                        fs.unlinkSync(imgPath);
                    } catch (e) {
                        console.error("Error deleting image file:", e);
                    }
                }
            });
        }

        // Cascade delete submissions for this task
        await TaskSubmission.deleteMany({ task: req.params.id });

        return res.status(200).json({ success: true, message: "Task and submissions deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};


// ==================== TRAINER SUBMISSIONS CONTROLLERS ====================

// GET /api/trainer/tasks/submissions
const getTrainerSubmissions = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const { batch, task, status } = req.query;

        // Fetch tasks created by this trainer to filter submissions
        const trainerTasks = await Task.find({ trainer: trainerId });
        const taskIds = trainerTasks.map(t => t._id);

        const filterQuery = { task: { $in: taskIds } };

        if (batch) {
            const batchTasks = await Task.find({ batch });
            const batchTaskIds = batchTasks.map(t => t._id);
            filterQuery.task = { $in: taskIds.filter(id => batchTaskIds.some(bid => bid.toString() === id.toString())) };
        }

        if (task) {
            filterQuery.task = task;
        }

        if (status) {
            filterQuery.status = status;
        }

        const submissions = await TaskSubmission.find(filterQuery)
            .populate("student", "name email")
            .populate({
                path: "task",
                select: "title dueDate maxMarks batch",
                populate: { path: "batch", select: "name code" }
            })
            .sort({ submittedAt: -1 });

        return res.status(200).json({ success: true, data: submissions });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// PUT /api/trainer/tasks/submissions/:id/grade
const gradeSubmission = async (req, res) => {
    try {
        const { marks, comments } = req.body;
        if (marks === undefined || marks === null) {
            return res.status(400).json({ success: false, message: "Marks are required for grading" });
        }

        // Find submission and make sure it belongs to trainer's tasks
        const submission = await TaskSubmission.findById(req.params.id).populate("task");
        if (!submission) {
            return res.status(404).json({ success: false, message: "Submission not found" });
        }

        if (submission.task.trainer.toString() !== req.user.id.toString()) {
            return res.status(403).json({ success: false, message: "Unauthorized to grade this submission" });
        }

        submission.marks = Number(marks);
        submission.comments = comments || "";
        submission.status = "graded";
        if (req.body.isApproved !== undefined) {
            submission.isApproved = req.body.isApproved === "true" || req.body.isApproved === true;
        }
        await submission.save();

        return res.status(200).json({ success: true, message: "Submission graded and updated successfully", data: submission });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// GET /api/tasks/showcase (Public — No Auth Required)
const getPublicApprovedSubmissions = async (req, res) => {
    try {
        const submissions = await TaskSubmission.find({ isApproved: true })
            .populate("student", "name avatar")
            .populate({
                path: "task",
                select: "title description maxMarks batch",
                populate: { path: "batch", select: "name code" }
            })
            .sort({ updatedAt: -1 });

        return res.status(200).json({ success: true, data: submissions });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};



// ==================== STUDENT CONTROLLERS ====================

// GET /api/student/tasks
const getStudentTasks = async (req, res) => {
    try {
        const student = await User.findById(req.user.id);
        if (!student || !student.batch) {
            return res.status(200).json({ success: true, data: [], message: "Student is not assigned to any batch." });
        }

        const tasks = await Task.find({ batch: student.batch })
            .populate("trainer", "name email")
            .sort({ dueDate: 1 });

        const tasksWithSubmissions = await Promise.all(
            tasks.map(async (task) => {
                const submission = await TaskSubmission.findOne({ task: task._id, student: req.user.id });
                return {
                    ...task.toObject(),
                    submission: submission ? {
                        _id: submission._id,
                        answers: submission.answers,
                        comments: submission.comments,
                        marks: submission.marks,
                        status: submission.status,
                        isApproved: submission.isApproved,
                        submittedAt: submission.submittedAt
                    } : null
                };
            })
        );

        return res.status(200).json({ success: true, data: tasksWithSubmissions });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// POST /api/student/tasks/:id/submit
const submitTask = async (req, res) => {
    try {
        const { answers, comments } = req.body;
        if (!answers || !answers.length) {
            return res.status(400).json({ success: false, message: "Answers are required for submission" });
        }

        const task = await Task.findById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, message: "Task not found" });
        }

        // Check if student is in the task's assigned batch
        const student = await User.findById(req.user.id);
        if (!student.batch || student.batch.toString() !== task.batch.toString()) {
            return res.status(403).json({ success: false, message: "You are not authorized to submit this task" });
        }

        // Check if already submitted
        const existingSubmission = await TaskSubmission.findOne({ task: task._id, student: req.user.id });
        if (existingSubmission) {
            return res.status(400).json({ success: false, message: "You have already submitted this task" });
        }

        // Determine if submission is late
        const isLate = new Date() > new Date(task.dueDate);
        const status = isLate ? "late" : "submitted";

        const submission = await TaskSubmission.create({
            task: task._id,
            student: req.user.id,
            answers,
            comments: comments || "",
            status,
            submittedAt: new Date()
        });

        return res.status(201).json({ success: true, message: "Task submitted successfully", data: submission });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// GET /api/student/tasks/submissions
const getStudentSubmissions = async (req, res) => {
    try {
        const submissions = await TaskSubmission.find({ student: req.user.id })
            .populate({
                path: "task",
                select: "title dueDate maxMarks fields trainer",
                populate: { path: "trainer", select: "name email" }
            })
            .sort({ submittedAt: -1 });

        return res.status(200).json({ success: true, data: submissions });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// PUT /api/trainer/tasks/submissions/:id/approve
const toggleSubmissionApproval = async (req, res) => {
    try {
        const { isApproved } = req.body;
        const submission = await TaskSubmission.findById(req.params.id).populate("task");
        if (!submission) {
            return res.status(404).json({ success: false, message: "Submission not found" });
        }

        // Trainer or Admin can change it
        if (req.user.role !== "admin" && submission.task.trainer.toString() !== req.user.id.toString()) {
            return res.status(403).json({ success: false, message: "Unauthorized to modify showcase approval" });
        }

        submission.isApproved = isApproved === "true" || isApproved === true;
        await submission.save();

        return res.status(200).json({ success: true, message: "Showcase approval status updated successfully", data: submission });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

// POST /api/trainer/tasks/import-excel
const createTaskWithExcel = async (req, res) => {
    try {
        const { title, description, batch, dueDate, maxMarks, googleSheetUrl } = req.body;

        if (!title || !batch || !dueDate) {
            return res.status(400).json({ success: false, message: "Task Title, Batch, and Due Date are required" });
        }

        if (!req.file && (!googleSheetUrl || !googleSheetUrl.trim())) {
            return res.status(400).json({ success: false, message: "Please upload an Excel/CSV file or enter a valid Google Sheets URL." });
        }

        let workbook = null;

        if (req.file) {
            workbook = xlsx.readFile(req.file.path);
        } else if (googleSheetUrl && googleSheetUrl.trim()) {
            const rawUrl = googleSheetUrl.trim();
            let csvExportUrl = "";

            if (rawUrl.includes("/pubhtml") || rawUrl.includes("/pub?")) {
                csvExportUrl = rawUrl.replace(/\/pubhtml.*$/, "/pub?output=csv");
            } else {
                const match = rawUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
                if (!match || !match[1]) {
                    return res.status(400).json({ success: false, message: "Invalid Google Sheets URL format. Please paste a valid Google Sheets link." });
                }
                const sheetId = match[1];
                csvExportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
            }

            try {
                const response = await axios.get(csvExportUrl, {
                    responseType: "arraybuffer",
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                    }
                });

                const textContent = Buffer.from(response.data).toString("utf-8").trim();
                if (textContent.startsWith("<!DOCTYPE") || textContent.startsWith("<html") || textContent.includes("<form")) {
                    return res.status(400).json({
                        success: false,
                        message: "The Google Sheet is restricted or private. Please set General Access in Google Sheets to 'Anyone with the link can view'."
                    });
                }

                workbook = xlsx.read(response.data, { type: "buffer" });
            } catch (fetchErr) {
                // Fallback attempt using gviz endpoint
                const match = rawUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
                if (match && match[1]) {
                    try {
                        const fallbackUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/gviz/tq?tqx=out:csv`;
                        const fbResponse = await axios.get(fallbackUrl, {
                            responseType: "arraybuffer",
                            headers: {
                                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
                            }
                        });
                        const fbText = Buffer.from(fbResponse.data).toString("utf-8").trim();
                        if (!fbText.startsWith("<!DOCTYPE") && !fbText.startsWith("<html")) {
                            workbook = xlsx.read(fbResponse.data, { type: "buffer" });
                        }
                    } catch (fbErr) {}
                }

                if (!workbook) {
                    return res.status(400).json({
                        success: false,
                        message: fetchErr.response?.data?.message || "Could not fetch Google Sheet. Please make sure sheet sharing is set to 'Anyone with the link can view'."
                    });
                }
            }
        }

        const sheetName = workbook.SheetNames[0];
        const rawRows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

        const fieldsArray = [
            { label: "Student Name", type: "text", required: true },
            { label: "Email", type: "text", required: false },
            { label: "Github Link", type: "url", required: true },
            { label: "Deployment Link (Vercel)", type: "url", required: true },
            { label: "Linkedin Link", type: "url", required: false }
        ];

        const task = await Task.create({
            title,
            description: description || "Imported showcase task via Excel / Google Sheets",
            batch,
            dueDate,
            maxMarks: maxMarks || 100,
            fields: fieldsArray,
            images: [],
            trainer: req.user.id
        });

        let importedCount = 0;

        for (const row of rawRows) {
            // Helper to get case-insensitive row value by key aliases
            const getVal = (...keys) => {
                for (const k of Object.keys(row)) {
                    const normalized = k.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
                    if (keys.some(alias => alias.replace(/[^a-z0-9]/g, "") === normalized)) {
                        return String(row[k]).trim();
                    }
                }
                return "";
            };

            const studentName = getVal("studentname", "name", "student", "fullName", "developer");
            const email = getVal("email", "emailaddress", "studentemail");
            const batchName = getVal("batch", "batchname", "code");
            const githubLink = getVal("githublink", "github", "githuburl", "repository", "repo");
            const deploymentLink = getVal("deploymentlinkvercel", "deploymentlink", "deployment", "livelink", "demolink", "websitelink", "projectlink", "liveurl", "vercel");
            const linkedinLink = getVal("linkedinlink", "linkedin", "linkedinurl", "profilelink");

            // Skip if row is completely empty
            if (!studentName && !email && !githubLink && !deploymentLink && !linkedinLink) continue;

            // Try to find registered student in DB by email or name
            let student = null;
            if (email) {
                student = await User.findOne({ role: "student", email: email.toLowerCase() });
            }
            if (!student && studentName) {
                student = await User.findOne({
                    role: "student",
                    name: { $regex: new RegExp(`^${studentName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") }
                });
            }

            const answers = [];
            if (studentName) answers.push({ label: "Student Name", value: studentName });
            if (email) answers.push({ label: "Email", value: email });
            if (githubLink) answers.push({ label: "Github Link", value: githubLink });
            if (deploymentLink) answers.push({ label: "Deployment Link (Vercel)", value: deploymentLink });
            if (linkedinLink) answers.push({ label: "Linkedin Link", value: linkedinLink });

            await TaskSubmission.create({
                task: task._id,
                student: student ? student._id : null,
                guestStudentName: studentName,
                guestBatchName: batchName,
                answers,
                comments: googleSheetUrl ? "Imported via Google Sheets Link" : "Imported via Excel sheet",
                status: "submitted",
                isApproved: false, // Default is NOT approved until admin/trainer approves
                submittedAt: new Date()
            });

            importedCount++;
        }

        // Clean up uploaded temp excel file if present
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (e) {
                console.error("Error removing temp file:", e);
            }
        }

        return res.status(201).json({
            success: true,
            message: `Task created and ${importedCount} student submission(s) imported from ${googleSheetUrl ? "Google Sheets" : "Excel sheet"}!`,
            data: { task, importedCount }
        });
    } catch (err) {
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
            try { fs.unlinkSync(req.file.path); } catch (e) {}
        }
        return res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = {
    createTaskTemplate,
    getTaskTemplates,
    deleteTaskTemplate,
    createTask,
    createTaskWithExcel,
    getTrainerTasks,
    deleteTask,
    getTrainerSubmissions,
    gradeSubmission,
    getStudentTasks,
    submitTask,
    getStudentSubmissions,
    getPublicApprovedSubmissions,
    toggleSubmissionApproval
};
