const Course = require("../models/Course");
const fs = require("fs");
const path = require("path");

/**
 * Create Course
 */
const createCourse = async (req, res) => {
    try {
        const {
            title,
            description,
            accessCode,
            isCodeRequired,
        } = req.body;

        if (!title) {
            return res.status(400).json({
                success: false,
                message: "Course title is required",
            });
        }

        const thumbnail = req.file
            ? `/uploads/${req.file.filename}`
            : "";

        let batchesArray = [];
        if (req.body.batches) {
            try {
                batchesArray = JSON.parse(req.body.batches);
            } catch (e) {
                if (typeof req.body.batches === 'string') {
                    batchesArray = req.body.batches.split(',').map(b => b.trim()).filter(Boolean);
                } else if (Array.isArray(req.body.batches)) {
                    batchesArray = req.body.batches;
                }
            }
        }

        const course = await Course.create({
            title,
            description,
            thumbnail,
            trainer: req.user.id,
            isCodeRequired,
            accessCode: isCodeRequired
                ? accessCode
                : "",
            batches: batchesArray,
        });

        return res.status(201).json({
            success: true,
            message: "Course created successfully",
            course,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get All Courses (Trainer)
 */
const getAllCourses = async (req, res) => {
    try {
        const courses = await Course.find({
            trainer: req.user.id,
        })
            .select("+accessCode")
            .populate("batches", "name code")
            .sort({
                createdAt: -1,
            });

        return res.status(200).json({
            success: true,
            count: courses.length,
            courses,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Get Course By Id
 */
const getCourseById = async (req, res) => {
    try {
        const course = await Course.findOne({
            _id: req.params.id,
            trainer: req.user.id,
        }).select("+accessCode").populate("batches", "name code");

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        return res.status(200).json({
            success: true,
            course,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Update Course
 */
const updateCourse = async (req, res) => {
    try {
        const {
            title,
            description,
            accessCode,
            isCodeRequired,
        } = req.body;

        const course = await Course.findOne({
            _id: req.params.id,
            trainer: req.user.id,
        }).select("+accessCode");

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        let batchesArray = [];
        if (req.body.batches) {
            try {
                batchesArray = JSON.parse(req.body.batches);
            } catch (e) {
                if (typeof req.body.batches === 'string') {
                    batchesArray = req.body.batches.split(',').map(b => b.trim()).filter(Boolean);
                } else if (Array.isArray(req.body.batches)) {
                    batchesArray = req.body.batches;
                }
            }
            course.batches = batchesArray;
        } else if (req.body.batches === "" || req.body.batches === null) {
            course.batches = [];
        }

        if (title !== undefined) course.title = title;
        if (description !== undefined) course.description = description;
        if (isCodeRequired !== undefined) {
            course.isCodeRequired = isCodeRequired;
            if (isCodeRequired === "true" || isCodeRequired === true) {
                if (accessCode !== undefined) course.accessCode = accessCode;
            } else {
                course.accessCode = "";
            }
        }

        if (req.file) {
            if (course.thumbnail) {
                const oldImagePath = path.join(
                    __dirname,
                    "..",
                    course.thumbnail.replace(
                        /^\/+/,
                        ""
                    )
                );

                if (
                    fs.existsSync(
                        oldImagePath
                    )
                ) {
                    fs.unlinkSync(
                        oldImagePath
                    );
                }
            }

            course.thumbnail = `/uploads/${req.file.filename}`;
        }

        await course.save();

        return res.status(200).json({
            success: true,
            message:
                "Course updated successfully",
            course,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Delete Course
 */
const deleteCourse = async (req, res) => {
    try {
        const course = await Course.findOne({
            _id: req.params.id,
            trainer: req.user.id,
        });

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        if (course.thumbnail) {
            const imagePath = path.join(
                __dirname,
                "..",
                course.thumbnail.replace(
                    /^\/+/,
                    ""
                )
            );

            if (
                fs.existsSync(imagePath)
            ) {
                fs.unlinkSync(imagePath);
            }
        }

        await course.deleteOne();

        return res.status(200).json({
            success: true,
            message:
                "Course deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Publish / Unpublish Course
 */
const publishCourse = async (
    req,
    res
) => {
    try {
        const { isPublished } =
            req.body;

        const course =
            await Course.findOneAndUpdate(
                {
                    _id: req.params.id,
                    trainer: req.user.id,
                },
                {
                    isPublished,
                },
                {
                    new: true,
                }
            );

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: isPublished
                ? "Course published successfully"
                : "Course unpublished successfully",
            course,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    createCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse,
    publishCourse,
};