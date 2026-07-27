const express = require("express");
const router = express.Router();
const {
    createTaskTemplate,
    getTaskTemplates,
    deleteTaskTemplate,
    createTask,
    createTaskWithExcel,
    getTrainerTasks,
    deleteTask,
    getTrainerSubmissions,
    gradeSubmission,
    toggleSubmissionApproval
} = require("../controllers/taskController");
const isTrainer = require("../middleware/isTrainer");


const upload = require("../config/multer");

// Task Template Routes
router.post("/templates", isTrainer, createTaskTemplate);
router.get("/templates", isTrainer, getTaskTemplates);
router.delete("/templates/:id", isTrainer, deleteTaskTemplate);

// Task Routes
router.post("/", isTrainer, upload.array("images", 5), createTask);
router.post("/import-excel", isTrainer, upload.single("excel"), createTaskWithExcel);
router.get("/", isTrainer, getTrainerTasks);
router.delete("/:id", isTrainer, deleteTask);

// Submission Routes
router.get("/submissions", isTrainer, getTrainerSubmissions);
router.put("/submissions/:id/grade", isTrainer, gradeSubmission);
router.put("/submissions/:id/approve", isTrainer, toggleSubmissionApproval);

module.exports = router;
