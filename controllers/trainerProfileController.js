// controllers/trainerProfileController.js
const User = require("../models/User");
const Course = require("../models/Course");
const StandaloneQuiz = require("../models/StandaloneQuiz");
const StudentCourse = require("../models/StudentCourse");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const path=require('path');
const fs = require('fs');


/**
 * Get trainer profile
 * GET /api/trainer/profile
 */
const getTrainerProfile = async (req, res) => {
    try {
        const trainerId = req.user.id;

        const trainer = await User.findById(trainerId).select("-password -__v");

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        // Get statistics
        const totalCourses = await Course.countDocuments({
            trainer: trainerId,
            isPublished: true,
        });

        const totalStandaloneQuizzes = await StandaloneQuiz.countDocuments({
            createdBy: trainerId,
            isPublished: true,
        });

        // Get total students enrolled in trainer's courses
        const courses = await Course.find({ trainer: trainerId }).select("_id");
        const courseIds = courses.map(c => c._id);
        const totalStudents = await StudentCourse.distinct("student", {
            course: { $in: courseIds },
        });

        // Get total quiz attempts across all courses
        const courseQuizAttempts = await StudentQuizAttempt.countDocuments({
            course: { $in: courseIds },
        });

        const standaloneQuizAttempts = await StandaloneQuizAttempt.countDocuments({
            quiz: { $in: await StandaloneQuiz.find({ createdBy: trainerId }).select("_id") },
        });

        const totalQuizAttempts = courseQuizAttempts + standaloneQuizAttempts;

        // Calculate average score
        const allAttempts = await StudentQuizAttempt.find({
            course: { $in: courseIds },
        }).select("percentage");

        const allStandaloneAttempts = await StandaloneQuizAttempt.find({
            quiz: { $in: await StandaloneQuiz.find({ createdBy: trainerId }).select("_id") },
        }).select("percentage");

        const allScores = [...allAttempts, ...allStandaloneAttempts];
        const avgScore = allScores.length > 0
            ? Math.round(allScores.reduce((sum, a) => sum + a.percentage, 0) / allScores.length)
            : 0;

        return res.status(200).json({
            success: true,
            data: {
                profile: {
                    _id: trainer._id,
                    name: trainer.name,
                    email: trainer.email,
                    avatar: trainer.avatar || null,
                    role: trainer.role,
                    bio: trainer.bio || "",
                    phone: trainer.phone || "",
                    location: trainer.location || "",
                    joinedAt: trainer.createdAt,
                },
                statistics: {
                    totalCourses,
                    totalStandaloneQuizzes,
                    totalStudents: totalStudents.length,
                    totalQuizAttempts,
                    averageScore: avgScore,
                },
            },
        });

    } catch (error) {
        console.error("Get trainer profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch profile",
        });
    }
};

/**
 * Update trainer profile
 * PUT /api/trainer/profile
 */
const updateTrainerProfile = async (req, res) => {
    try {
        const trainerId = req.user.id;
        const { name, bio, phone, location } = req.body;

        const trainer = await User.findById(trainerId);

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        if (name) trainer.name = name;
        if (bio !== undefined) trainer.bio = bio;
        if (phone !== undefined) trainer.phone = phone;
        if (location !== undefined) trainer.location = location;

        await trainer.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: {
                _id: trainer._id,
                name: trainer.name,
                email: trainer.email,
                avatar: trainer.avatar || null,
                bio: trainer.bio || "",
                phone: trainer.phone || "",
                location: trainer.location || "",
            },
        });

    } catch (error) {
        console.error("Update trainer profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update profile",
        });
    }
};

/**
 * Upload trainer avatar
 * POST /api/trainer/profile/avatar
 */
const uploadAvatar = async (req, res) => {
    try {
        const trainerId = req.user.id;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image",
            });
        }

        const trainer = await User.findById(trainerId);

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        // Delete old avatar if exists
        if (trainer.avatar) {
            const oldAvatarPath = path.join(__dirname, "../uploads/", path.basename(trainer.avatar));
            if (fs.existsSync(oldAvatarPath)) {
                fs.unlinkSync(oldAvatarPath);
            }
        }

        const avatarUrl = `/uploads/${req.file.filename}`;

        trainer.avatar = avatarUrl;
        await trainer.save();

        return res.status(200).json({
            success: true,
            message: "Avatar uploaded successfully",
            data: {
                avatar: avatarUrl,
            },
        });

    } catch (error) {
        console.error("Upload avatar error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to upload avatar",
        });
    }
};

/**
 * Remove trainer avatar
 * DELETE /api/trainer/profile/avatar
 */
const removeAvatar = async (req, res) => {
    try {
        const trainerId = req.user.id;

        const trainer = await User.findById(trainerId);

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        if (trainer.avatar) {
            const avatarPath = path.join(__dirname, "../uploads/", path.basename(trainer.avatar));
            if (fs.existsSync(avatarPath)) {
                fs.unlinkSync(avatarPath);
            }
        }

        trainer.avatar = null;
        await trainer.save();

        return res.status(200).json({
            success: true,
            message: "Avatar removed successfully",
        });

    } catch (error) {
        console.error("Remove avatar error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to remove avatar",
        });
    }
};

module.exports = {
    getTrainerProfile,
    updateTrainerProfile,
    uploadAvatar,
    removeAvatar,
};