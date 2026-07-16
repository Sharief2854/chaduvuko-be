// routes/studentProfileRoutes.js
const express = require("express");
const router = express.Router();
const {
    getStudentProfile,
    updateStudentProfile,
    uploadAvatar,
    removeAvatar,
} = require("../controllers/studentProfileController");
const upload = require("../config/multer");
const isStudent = require("../middleware/isStudent");


router.get("/profile", isStudent, getStudentProfile);
router.put("/profile", isStudent, updateStudentProfile);
router.post("/profile/avatar", isStudent, upload.single("avatar"), uploadAvatar);
router.delete("/profile/avatar", isStudent, removeAvatar);

module.exports = router;