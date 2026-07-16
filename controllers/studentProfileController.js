// controllers/studentProfileController.js
const User = require("../models/User");
const StudentCourse = require("../models/StudentCourse");
const StudentQuizAttempt = require("../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../models/StandaloneQuizAttempt");
const fs = require("fs");
const path = require("path");

// ✅ Define the correct uploads path (directly in uploads folder)
const UPLOADS_DIR = path.join(__dirname, "../uploads");

/**
 * Get student profile
 * GET /api/student/profile
 */
const getStudentProfile = async (req, res) => {
    try {
        const studentId = req.user.id;

        const student = await User.findById(studentId).select("-password -__v").populate("batch", "name code");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Get statistics
        const enrolledCourses = await StudentCourse.countDocuments({ student: studentId });
        const completedCourses = await StudentCourse.countDocuments({
            student: studentId,
            completed: true
        });

        const courseQuizAttempts = await StudentQuizAttempt.countDocuments({ student: studentId });
        const standaloneQuizAttempts = await StandaloneQuizAttempt.countDocuments({ student: studentId });
        const totalQuizAttempts = courseQuizAttempts + standaloneQuizAttempts;

        const passedCourseQuizzes = await StudentQuizAttempt.countDocuments({
            student: studentId,
            passed: true
        });
        const passedStandaloneQuizzes = await StandaloneQuizAttempt.countDocuments({
            student: studentId,
            passed: true
        });
        const totalPassedQuizzes = passedCourseQuizzes + passedStandaloneQuizzes;

        // Calculate average score
        const allAttempts = await StudentQuizAttempt.find({ student: studentId }).select("percentage");
        const allStandaloneAttempts = await StandaloneQuizAttempt.find({ student: studentId }).select("percentage");
        const allScores = [...allAttempts, ...allStandaloneAttempts];

        const avgScore = allScores.length > 0
            ? Math.round(allScores.reduce((sum, a) => sum + a.percentage, 0) / allScores.length)
            : 0;

        return res.status(200).json({
            success: true,
            data: {
                profile: {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    avatar: student.avatar || null,
                    role: student.role,
                    bio: student.bio || "",
                    phone: student.phone || "",
                    location: student.location || "",
                    joinedAt: student.createdAt,
                    batch: student.batch || null,
                },
                statistics: {
                    enrolledCourses,
                    completedCourses,
                    totalQuizAttempts,
                    totalPassedQuizzes,
                    averageScore: avgScore,
                    passRate: totalQuizAttempts > 0
                        ? Math.round((totalPassedQuizzes / totalQuizAttempts) * 100)
                        : 0,
                },
            },
        });

    } catch (error) {
        console.error("Get student profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch profile",
        });
    }
};

/**
 * Update student profile
 * PUT /api/student/profile
 */
const updateStudentProfile = async (req, res) => {
    try {
        const studentId = req.user.id;
        const { name, bio, phone, location } = req.body;

        const student = await User.findById(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        if (name) student.name = name;
        if (bio !== undefined) student.bio = bio;
        if (phone !== undefined) student.phone = phone;
        if (location !== undefined) student.location = location;

        await student.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: {
                _id: student._id,
                name: student.name,
                email: student.email,
                avatar: student.avatar || null,
                bio: student.bio || "",
                phone: student.phone || "",
                location: student.location || "",
            },
        });

    } catch (error) {
        console.error("Update student profile error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update profile",
        });
    }
};

/**
 * Upload student avatar (Local Storage - Directly in uploads folder)
 * POST /api/student/profile/avatar
 */
const uploadAvatar = async (req, res) => {
    try {
        const studentId = req.user.id;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image",
            });
        }

        const student = await User.findById(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // ✅ Delete old avatar if exists (from uploads folder)
        if (student.avatar) {
            const filename = path.basename(student.avatar);
            const oldAvatarPath = path.join(UPLOADS_DIR, filename);
            if (fs.existsSync(oldAvatarPath)) {
                fs.unlinkSync(oldAvatarPath);
            }
        }

        // ✅ Generate URL for the uploaded file (directly in uploads)
        const avatarUrl = `/uploads/${req.file.filename}`;

        // Update user
        student.avatar = avatarUrl;
        await student.save();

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
 * Remove student avatar
 * DELETE /api/student/profile/avatar
 */
const removeAvatar = async (req, res) => {
    try {
        const studentId = req.user.id;

        const student = await User.findById(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // ✅ Delete avatar file from uploads folder
        if (student.avatar) {
            const filename = path.basename(student.avatar);
            const avatarPath = path.join(UPLOADS_DIR, filename);
            if (fs.existsSync(avatarPath)) {
                fs.unlinkSync(avatarPath);
            }
        }

        student.avatar = null;
        await student.save();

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
    getStudentProfile,
    updateStudentProfile,
    uploadAvatar,
    removeAvatar,
};