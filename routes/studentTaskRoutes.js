const express = require("express");
const router = express.Router();
const {
    getStudentTasks,
    submitTask,
    getStudentSubmissions,
} = require("../controllers/taskController");
const isStudent = require("../middleware/isStudent");

// Task and submission routes for students
router.get("/", isStudent, getStudentTasks);
router.post("/:id/submit", isStudent, submitTask);
router.get("/submissions", isStudent, getStudentSubmissions);

module.exports = router;
