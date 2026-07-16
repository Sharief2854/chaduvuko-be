// routes/batchRoutes.js
const express = require("express");
const router = express.Router();
const isTrainer = require("../middleware/isTrainer");
const {
    createBatch,
    getTrainerBatches,
    getBatchById,
    updateBatch,
    deleteBatch,
    getBatchStudents,
    removeStudentFromBatch,
} = require("../controllers/batchController");

// All routes here are trainer-protected (isTrainer applied in index.js)
router.post("/", createBatch);
router.get("/", getTrainerBatches);
router.get("/:id", getBatchById);
router.put("/:id", updateBatch);
router.delete("/:id", deleteBatch);
router.get("/:id/students", getBatchStudents);
router.delete("/:id/students/:studentId", removeStudentFromBatch);

module.exports = router;
