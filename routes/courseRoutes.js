const express = require("express");

const {
    createCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse,
    publishCourse,
} = require("../controllers/courseController");
const upload = require("../config/multer");


const router = express.Router();

router.post("/",upload.single("thumbnail"),createCourse);
router.get("/", getAllCourses);
router.get("/:id", getCourseById);
router.put("/:id", upload.single("thumbnail"), updateCourse);
router.delete("/:id", deleteCourse);
router.patch("/:id/publish",publishCourse);

module.exports = router;