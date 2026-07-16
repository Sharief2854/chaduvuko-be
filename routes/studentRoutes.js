
const express = require("express");
const { getPublishedCourses, getCourseTopics, getCourseById, getEnrolledCourses, getTopicQuizzes, getQuizDetails, submitQuiz } = require("../controllers/studentController");
const { enrollCourse } = require("../controllers/enrollCourseController");
const router = express.Router();

router.get("/", getPublishedCourses);
router.get("/enrolled",getEnrolledCourses);
router.get(
    "/:courseId",
    getCourseById
)
router.get("/:courseId/topics", getCourseTopics);

router.post("/:courseId/enroll", enrollCourse);

router.get("/topics/:topicId/quizzes",getTopicQuizzes);
router.get(
    "/quizzes/:quizId",
    getQuizDetails
);

// Submit quiz
router.post(
    "/quizzes/:quizId/submit",
    submitQuiz
);


// router.get("/my-courses", getMyCourses);

// router.get("/:courseId/check", checkEnrollment);

module.exports = router;