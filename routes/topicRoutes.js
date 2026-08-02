const express = require("express");

const {
    createTopic,
    getTopicsByCourse,
    getTopicById,
    updateTopic,
    deleteTopic,
    bulkUploadTopics,
    publishTopic,
    unpublishTopic,
    getPublishedTopicsByCourse,
    reorderTopics,
} = require("../controllers/topicController");

const router = express.Router();

// ----- Trainer Routes -----

// Reorder topics
router.put("/reorder", reorderTopics);

// Create a new topic (unpublished by default)
router.post("/", createTopic);

// Get all topics for a course (trainer view - includes unpublished)
router.get("/course/:courseId", getTopicsByCourse);

// Get a single topic by ID
router.get("/:id", getTopicById);

// Update a topic
router.put("/:id", updateTopic);

// Delete a topic
router.delete("/:id", deleteTopic);

// Bulk upload topics (all created as unpublished)
router.post("/courses/:courseId/bulk", bulkUploadTopics);

// Publish a topic - syncs with enrolled students
router.put("/:topicId/publish", publishTopic);

// Unpublish a topic - removes from all students
router.put("/:topicId/unpublish", unpublishTopic);

// ----- Student Routes -----

// // Get only published topics for a course (student view)
// router.get("/course/:courseId/published", getPublishedTopicsByCourse);

module.exports = router;