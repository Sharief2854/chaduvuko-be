const express = require("express");

const {
    addTrainer,
    getAllTrainers,
    getTrainerById,
    updateTrainer,
    deleteTrainer,
} = require("../controllers/adminController");
const { updateTrainerStatus } = require("../controllers/adminController");
const {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    getStudentStatistics,
    enrollStudentInCourse,
} = require("../controllers/admin/studentManagement");
const { getAdminProfile, updateAdminProfile, uploadAvatar, removeAvatar } = require("../controllers/admin/adminProfileController");
const upload = require("../config/multer");
const router = express.Router();

router.post("/trainers", addTrainer);
router.get("/trainers", getAllTrainers);
router.get("/trainers/:id", getTrainerById);
router.put("/trainers/:id", updateTrainer);
router.delete("/trainers/:id", deleteTrainer);
router.patch("/trainers/:id/status",updateTrainerStatus);

// Student management routes
router.get("/students", getAllStudents);
router.get("/students/statistics", getStudentStatistics);
router.get("/students/:studentId", getStudentById);
router.post("/students", createStudent);
router.put("/students/:studentId", updateStudent);
router.delete("/students/:studentId", deleteStudent);
router.post("/students/:studentId/enroll/:courseId", enrollStudentInCourse);

// Get admin profile
router.get("/profile", getAdminProfile);

// Update admin profile
router.put("/profile", updateAdminProfile);

// Upload avatar
router.post("/profile/avatar", upload.single("avatar"), uploadAvatar);

// Remove avatar
router.delete("/profile/avatar", removeAvatar);

module.exports = router;