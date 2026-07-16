// controllers/admin/adminProfileController.js
const User = require("../../models/User");
const Course = require("../../models/Course");
const StudentCourse = require("../../models/StudentCourse");
const StudentQuizAttempt = require("../../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../../models/StandaloneQuizAttempt");
const fs = require("fs");
const path = require("path");

/**
 * Get admin profile
 * GET /api/admin/profile
 */
const getAdminProfile = async (req, res) => {
    try {
        const adminId = req.user.id;

        const admin = await User.findById(adminId).select("-password -__v");

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin not found",
            });
        }

        // Get statistics
        const totalStudents = await User.countDocuments({ role: "student" });
        const totalTrainers = await User.countDocuments({ role: "trainer" });
        const totalCourses = await Course.countDocuments({ isPublished: true });

        const enrolledStudents = await StudentCourse.distinct("student");
        const totalEnrolledStudents = enrolledStudents.length;

        const completedStudents = await StudentCourse.distinct("student", {
            completed: true,
        });
        const totalCompletedStudents = completedStudents.length;

        // Get quiz stats
        const courseQuizAttempts = await StudentQuizAttempt.countDocuments();
        const standaloneQuizAttempts = await StandaloneQuizAttempt.countDocuments();
        const totalQuizAttempts = courseQuizAttempts + standaloneQuizAttempts;

        const passedCourseQuizzes = await StudentQuizAttempt.countDocuments({ passed: true });
        const passedStandaloneQuizzes = await StandaloneQuizAttempt.countDocuments({ passed: true });
        const totalPassedQuizzes = passedCourseQuizzes + passedStandaloneQuizzes;

        return res.status(200).json({
            success: true,
            data: {
                profile: {
                    _id: admin._id,
                    name: admin.name,
                    email: admin.email,
                    avatar: admin.avatar || null,
                    role: admin.role,
                    bio: admin.bio || "",
                    phone: admin.phone || "",
                    location: admin.location || "",
                    joinedAt: admin.createdAt,
                },
                statistics: {
                    totalStudents,
                    totalTrainers,
                    totalCourses,
                    totalEnrolledStudents,
                    totalCompletedStudents,
                    totalQuizAttempts,
                    totalPassedQuizzes,
                    passRate: totalQuizAttempts > 0
                        ? Math.round((totalPassedQuizzes / totalQuizAttempts) * 100)
                        : 0,
                },
            },
        });

    } catch (error) {
        console.error("Get admin profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch profile",
        });
    }
};

/**
 * Update admin profile
 * PUT /api/admin/profile
 */
const updateAdminProfile = async (req, res) => {
    try {
        const adminId = req.user.id;
        const { name, bio, phone, location } = req.body;

        const admin = await User.findById(adminId);

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin not found",
            });
        }

        if (name) admin.name = name;
        if (bio !== undefined) admin.bio = bio;
        if (phone !== undefined) admin.phone = phone;
        if (location !== undefined) admin.location = location;

        await admin.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: {
                _id: admin._id,
                name: admin.name,
                email: admin.email,
                avatar: admin.avatar || null,
                bio: admin.bio || "",
                phone: admin.phone || "",
                location: admin.location || "",
            },
        });

    } catch (error) {
        console.error("Update admin profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update profile",
        });
    }
};

/**
 * Upload admin avatar
 * POST /api/admin/profile/avatar
 */
const uploadAvatar = async (req, res) => {
    try {
        const adminId = req.user.id;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image",
            });
        }

        const admin = await User.findById(adminId);

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin not found",
            });
        }

        // Delete old avatar if exists
        if (admin.avatar) {
            const oldAvatarPath = path.join(__dirname, "../../uploads/", path.basename(admin.avatar));
            if (fs.existsSync(oldAvatarPath)) {
                fs.unlinkSync(oldAvatarPath);
            }
        }

        const avatarUrl = `/uploads/${req.file.filename}`;

        admin.avatar = avatarUrl;
        await admin.save();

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
 * Remove admin avatar
 * DELETE /api/admin/profile/avatar
 */
const removeAvatar = async (req, res) => {
    try {
        const adminId = req.user.id;

        const admin = await User.findById(adminId);

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin not found",
            });
        }

        if (admin.avatar) {
            const avatarPath = path.join(__dirname, "../../uploads/", path.basename(admin.avatar));
            if (fs.existsSync(avatarPath)) {
                fs.unlinkSync(avatarPath);
            }
        }

        admin.avatar = null;
        await admin.save();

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
    getAdminProfile,
    updateAdminProfile,
    uploadAvatar,
    removeAvatar,
};