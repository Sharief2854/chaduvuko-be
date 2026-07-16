// routes/trainerProfileRoutes.js
const express = require("express");
const router = express.Router();
const {
    getTrainerProfile,
    updateTrainerProfile,
    uploadAvatar,
    removeAvatar,
} = require("../controllers/trainerProfileController");
const isTrainer = require("../middleware/isTrainer");
const upload = require("../config/multer");

// Get trainer profile
router.get("/profile", isTrainer, getTrainerProfile);

// Update trainer profile
router.put("/profile", isTrainer, updateTrainerProfile);

// Upload avatar
router.post("/profile/avatar", isTrainer, upload.single("avatar"), uploadAvatar);

// Remove avatar
router.delete("/profile/avatar", isTrainer, removeAvatar);

module.exports = router;