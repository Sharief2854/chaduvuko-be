// controllers/admin/studentManagement.js
const User = require("../../models/User");
const StudentCourse = require("../../models/StudentCourse");
const StudentTopicProgress = require("../../models/StudentTopicProgress");
const StudentQuizAttempt = require("../../models/StudentQuizAttempt");
const StandaloneQuizAttempt = require("../../models/StandaloneQuizAttempt");
const Course = require("../../models/Course");
const bcrypt = require("bcryptjs");

/**
 * Get all students with filters and pagination
 * GET /api/admin/students
 */
const getAllStudents = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = "",
            status = "all",
            sortBy = "createdAt",
            sortOrder = "desc",
        } = req.query;

        // Build query
        const query = { role: "student" };

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }

        // Status filter (active/inactive)
        if (status !== "all") {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            if (status === "active") {
                const activeStudents = await StudentQuizAttempt.distinct("student", {
                    createdAt: { $gte: thirtyDaysAgo },
                });
                const activeStandalone = await StandaloneQuizAttempt.distinct("student", {
                    createdAt: { $gte: thirtyDaysAgo },
                });
                const allActive = [...new Set([...activeStudents, ...activeStandalone])];
                query._id = { $in: allActive };
            } else if (status === "inactive") {
                const activeStudents = await StudentQuizAttempt.distinct("student", {
                    createdAt: { $gte: thirtyDaysAgo },
                });
                const activeStandalone = await StandaloneQuizAttempt.distinct("student", {
                    createdAt: { $gte: thirtyDaysAgo },
                });
                const allActive = [...new Set([...activeStudents, ...activeStandalone])];
                query._id = { $nin: allActive };
            }
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const sortOptions = {};
        sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

        // Get students
        const students = await User.find(query)
            .select("-password -__v")
            .sort(sortOptions)
            .skip(skip)
            .limit(parseInt(limit));

        const totalStudents = await User.countDocuments(query);

        // Get stats for each student
        const studentsWithStats = await Promise.all(
            students.map(async (student) => {
                // Enrolled courses
                const enrolledCourses = await StudentCourse.countDocuments({
                    student: student._id,
                });

                const completedCourses = await StudentCourse.countDocuments({
                    student: student._id,
                    completed: true,
                });

                // Quiz attempts
                const courseAttempts = await StudentQuizAttempt.countDocuments({
                    student: student._id,
                });
                const standaloneAttempts = await StandaloneQuizAttempt.countDocuments({
                    student: student._id,
                });
                const totalAttempts = courseAttempts + standaloneAttempts;

                // Average score
                const allAttempts = await StudentQuizAttempt.find({
                    student: student._id,
                }).select("percentage");
                const allStandalone = await StandaloneQuizAttempt.find({
                    student: student._id,
                }).select("percentage");
                const allScores = [...allAttempts, ...allStandalone];

                const avgScore = allScores.length > 0
                    ? Math.round(allScores.reduce((sum, a) => sum + a.percentage, 0) / allScores.length)
                    : 0;

                // Last active
                const lastAttempt = await StudentQuizAttempt.findOne({
                    student: student._id,
                }).sort({ createdAt: -1 });

                const lastStandalone = await StandaloneQuizAttempt.findOne({
                    student: student._id,
                }).sort({ createdAt: -1 });

                let lastActive = null;
                if (lastAttempt || lastStandalone) {
                    const dates = [];
                    if (lastAttempt) dates.push(lastAttempt.createdAt);
                    if (lastStandalone) dates.push(lastStandalone.createdAt);
                    lastActive = new Date(Math.max(...dates));
                }

                // Check if active (last 30 days)
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                const isActive = lastActive && lastActive >= thirtyDaysAgo;

                return {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    avatar: student.avatar || null,
                    enrolledCourses,
                    completedCourses,
                    totalAttempts,
                    avgScore,
                    lastActive,
                    isActive,
                    createdAt: student.createdAt,
                };
            })
        );

        return res.status(200).json({
            success: true,
            data: {
                students: studentsWithStats,
                totalStudents,
                totalPages: Math.ceil(totalStudents / parseInt(limit)),
                currentPage: parseInt(page),
                limit: parseInt(limit),
            },
        });

    } catch (error) {
        console.error("Get all students error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch students",
        });
    }
};

/**
 * Get student details by ID
 * GET /api/admin/students/:studentId
 */
const getStudentById = async (req, res) => {
    try {
        const { studentId } = req.params;

        const student = await User.findById(studentId).select("-password -__v");

        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Get enrolled courses with progress
        const enrollments = await StudentCourse.find({ student: studentId })
            .populate({
                path: "course",
                select: "title description thumbnail",
            })
            .populate("currentTopic", "topicName order");

        const courseProgress = enrollments.map(enrollment => ({
            courseId: enrollment.course._id,
            courseTitle: enrollment.course.title,
            progress: enrollment.progress,
            completed: enrollment.completed,
            totalTopics: enrollment.totalTopics,
            completedTopics: enrollment.completedTopics,
            currentTopic: enrollment.currentTopic,
            enrolledAt: enrollment.enrolledAt,
        }));

        // Get quiz attempts
        const courseAttempts = await StudentQuizAttempt.find({ student: studentId })
            .populate({
                path: "quiz",
                select: "title",
            })
            .populate({
                path: "topic",
                select: "topicName",
            })
            .populate({
                path: "course",
                select: "title",
            })
            .sort({ createdAt: -1 });

        const standaloneAttempts = await StandaloneQuizAttempt.find({ student: studentId })
            .populate({
                path: "quiz",
                select: "title",
            })
            .sort({ createdAt: -1 });

        // Calculate statistics
        const totalCourseAttempts = courseAttempts.length;
        const totalStandaloneAttempts = standaloneAttempts.length;
        const totalAttempts = totalCourseAttempts + totalStandaloneAttempts;

        const passedCourse = courseAttempts.filter(a => a.passed).length;
        const passedStandalone = standaloneAttempts.filter(a => a.passed).length;
        const totalPassed = passedCourse + passedStandalone;

        const allScores = [...courseAttempts, ...standaloneAttempts];
        const avgScore = allScores.length > 0
            ? Math.round(allScores.reduce((sum, a) => sum + a.percentage, 0) / allScores.length)
            : 0;

        // Topic progress
        const topicProgress = await StudentTopicProgress.find({ student: studentId })
            .populate({
                path: "topic",
                select: "topicName order",
            })
            .populate({
                path: "course",
                select: "title",
            });

        const formattedTopicProgress = topicProgress.map(tp => ({
            topicName: tp.topic?.topicName || "Unknown",
            courseName: tp.course?.title || "Unknown",
            status: tp.status,
            progress: tp.progress,
            quizzesCompleted: tp.quizzesCompleted,
            totalQuizzes: tp.totalQuizzes,
            completedAt: tp.completedAt,
        }));

        // Last active
        const lastAttempt = await StudentQuizAttempt.findOne({ student: studentId })
            .sort({ createdAt: -1 });
        const lastStandalone = await StandaloneQuizAttempt.findOne({ student: studentId })
            .sort({ createdAt: -1 });

        let lastActive = null;
        if (lastAttempt || lastStandalone) {
            const dates = [];
            if (lastAttempt) dates.push(lastAttempt.createdAt);
            if (lastStandalone) dates.push(lastStandalone.createdAt);
            lastActive = new Date(Math.max(...dates));
        }

        return res.status(200).json({
            success: true,
            data: {
                student: {
                    _id: student._id,
                    name: student.name,
                    email: student.email,
                    avatar: student.avatar || null,
                    bio: student.bio || "",
                    phone: student.phone || "",
                    location: student.location || "",
                    joinedAt: student.createdAt,
                },
                statistics: {
                    enrolledCourses: enrollments.length,
                    completedCourses: enrollments.filter(e => e.completed).length,
                    totalQuizAttempts: totalAttempts,
                    passedQuizzes: totalPassed,
                    averageScore: avgScore,
                    lastActive,
                },
                courseProgress,
                topicProgress: formattedTopicProgress,
                recentAttempts: [...courseAttempts, ...standaloneAttempts]
                    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                    .slice(0, 10)
                    .map(a => ({
                        quizTitle: a.quiz?.title || "Unknown Quiz",
                        topicName: a.topic?.topicName || "",
                        courseName: a.course?.title || "",
                        score: a.score,
                        totalMarks: a.totalMarks,
                        percentage: a.percentage,
                        passed: a.passed,
                        completedAt: a.completedAt,
                    })),
            },
        });

    } catch (error) {
        console.error("Get student by ID error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch student details",
        });
    }
};

/**
 * Create a new student (by admin)
 * POST /api/admin/students
 */
const createStudent = async (req, res) => {
    try {
        const { name, email, password, role = "student" } = req.body;

        // Validate
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required",
            });
        }

        // Check if email already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "Email already registered",
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create student
        const student = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "student",
        });

        return res.status(201).json({
            success: true,
            message: "Student created successfully",
            data: {
                _id: student._id,
                name: student.name,
                email: student.email,
                role: student.role,
                createdAt: student.createdAt,
            },
        });

    } catch (error) {
        console.error("Create student error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to create student",
        });
    }
};

/**
 * Update student (by admin)
 * PUT /api/admin/students/:studentId
 */
const updateStudent = async (req, res) => {
    try {
        const { studentId } = req.params;
        const { name, email, bio, phone, location, role, isActive } = req.body;

        const student = await User.findById(studentId);

        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Check if email is being changed and already exists
        if (email && email !== student.email) {
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    message: "Email already registered",
                });
            }
            student.email = email;
        }

        if (name) student.name = name;
        if (bio !== undefined) student.bio = bio;
        if (phone !== undefined) student.phone = phone;
        if (location !== undefined) student.location = location;
        if (role) student.role = role;

        await student.save();

        return res.status(200).json({
            success: true,
            message: "Student updated successfully",
            data: {
                _id: student._id,
                name: student.name,
                email: student.email,
                role: student.role,
                bio: student.bio,
                phone: student.phone,
                location: student.location,
                updatedAt: student.updatedAt,
            },
        });

    } catch (error) {
        console.error("Update student error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update student",
        });
    }
};

/**
 * Delete student (by admin)
 * DELETE /api/admin/students/:studentId
 */
const deleteStudent = async (req, res) => {
    try {
        const { studentId } = req.params;

        const student = await User.findById(studentId);

        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Delete all related data
        await StudentCourse.deleteMany({ student: studentId });
        await StudentTopicProgress.deleteMany({ student: studentId });
        await StudentQuizAttempt.deleteMany({ student: studentId });
        await StandaloneQuizAttempt.deleteMany({ student: studentId });

        // Delete student
        await student.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Student deleted successfully",
        });

    } catch (error) {
        console.error("Delete student error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to delete student",
        });
    }
};

/**
 * Get student statistics overview (for admin dashboard)
 * GET /api/admin/students/statistics
 */
const getStudentStatistics = async (req, res) => {
    try {
        const totalStudents = await User.countDocuments({ role: "student" });

        // Active students (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const activeCourseStudents = await StudentQuizAttempt.distinct("student", {
            createdAt: { $gte: thirtyDaysAgo },
        });
        const activeStandaloneStudents = await StandaloneQuizAttempt.distinct("student", {
            createdAt: { $gte: thirtyDaysAgo },
        });
        const allActive = [...new Set([...activeCourseStudents, ...activeStandaloneStudents])];
        const activeStudents = allActive.length;

        // Enrolled students
        const enrolledStudents = await StudentCourse.distinct("student");
        const enrolledCount = enrolledStudents.length;

        // Completed courses
        const completedStudents = await StudentCourse.distinct("student", {
            completed: true,
        });
        const completedCount = completedStudents.length;

        // Average progress
        const allProgress = await StudentCourse.find({}).select("progress");
        const avgProgress = allProgress.length > 0
            ? Math.round(allProgress.reduce((sum, c) => sum + c.progress, 0) / allProgress.length)
            : 0;

        // Recent students (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const recentStudents = await User.countDocuments({
            role: "student",
            createdAt: { $gte: sevenDaysAgo },
        });

        return res.status(200).json({
            success: true,
            data: {
                totalStudents,
                activeStudents,
                enrolledStudents: enrolledCount,
                completedStudents: completedCount,
                averageProgress: avgProgress,
                recentStudents,
            },
        });

    } catch (error) {
        console.error("Get student statistics error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch student statistics",
        });
    }
};

/**
 * Enroll student in a course (by admin)
 * POST /api/admin/students/:studentId/enroll/:courseId
 */
const enrollStudentInCourse = async (req, res) => {
    try {
        const { studentId, courseId } = req.params;

        // Check student
        const student = await User.findById(studentId);
        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Check course
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        // Check if already enrolled
        const existingEnrollment = await StudentCourse.findOne({
            student: studentId,
            course: courseId,
        });

        if (existingEnrollment) {
            return res.status(400).json({
                success: false,
                message: "Student already enrolled in this course",
            });
        }

        // Get topics
        const topics = await Topic.find({ course: courseId }).sort({ order: 1 });
        if (topics.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Course has no topics",
            });
        }

        // Create enrollment
        const enrollment = await StudentCourse.create({
            student: studentId,
            course: courseId,
            currentTopic: topics[0]._id,
            totalTopics: topics.length,
            completedTopics: 0,
            progress: 0,
        });

        // Create topic progress
        const topicProgress = [];
        for (let i = 0; i < topics.length; i++) {
            const topic = topics[i];
            const totalQuizzes = await Quiz.countDocuments({
                topic: topic._id,
                isPublished: true,
            });

            topicProgress.push({
                student: studentId,
                course: courseId,
                topic: topic._id,
                status: i === 0 ? "unlocked" : "locked",
                videoCompleted: false,
                quizzesCompleted: 0,
                totalQuizzes,
                progress: 0,
            });
        }

        await StudentTopicProgress.insertMany(topicProgress);

        return res.status(201).json({
            success: true,
            message: "Student enrolled in course successfully",
            data: {
                enrollment,
                topicsCount: topics.length,
            },
        });

    } catch (error) {
        console.error("Enroll student error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to enroll student",
        });
    }
};

module.exports = {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    getStudentStatistics,
    enrollStudentInCourse,
};