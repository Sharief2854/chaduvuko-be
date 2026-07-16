const User = require("../models/User");
const bcrypt = require("bcrypt");

// add trainer
const addTrainer = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const existingTrainer = await User.findOne({
            email,
        });

        if (existingTrainer) {
            return res.status(400).json({
                success: false,
                message: "Trainer already exists",
            });
        }

        const hashedPassword =
            await bcrypt.hash(password, 10);

        const trainer = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "trainer",
            isRegistered: true,
        });

        res.status(201).json({
            success: true,
            message: "Trainer created successfully",
            trainer,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// het all tariners
const getAllTrainers = async (
    req,
    res
) => {
    try {
        const trainers =
            await User.find({
                role: "trainer",
            }).select("-password");

        res.status(200).json({
            success: true,
            count: trainers.length,
            trainers,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

const getTrainerById = async (
    req,
    res
) => {
    try {
        const trainer =
            await User.findOne({
                _id: req.params.id,
                role: "trainer",
            }).select("-password");

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        res.status(200).json({
            success: true,
            trainer,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};


const updateTrainer = async (
    req,
    res
) => {
    try {
        const { name, email } = req.body;

        const trainer =
            await User.findOneAndUpdate(
                {
                    _id: req.params.id,
                    role: "trainer",
                },
                {
                    name,
                    email,
                },
                {
                    new: true,
                }
            );

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        res.status(200).json({
            success: true,
            message:
                "Trainer updated successfully",
            trainer,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};


const deleteTrainer = async (
    req,
    res
) => {
    try {
        const trainer =
            await User.findOneAndDelete({
                _id: req.params.id,
                role: "trainer",
            });

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        res.status(200).json({
            success: true,
            message:
                "Trainer deleted successfully",
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};


const updateTrainerStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        const trainer = await User.findOneAndUpdate(
            {
                _id: id,
                role: "trainer",
            },
            {
                isActive,
            },
            {
                new: true,
            }
        ).select("-password");

        if (!trainer) {
            return res.status(404).json({
                success: false,
                message: "Trainer not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: `Trainer ${isActive ? "activated" : "deactivated"
                } successfully`,
            trainer,
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
};

module.exports={
    addTrainer,
    getAllTrainers,
    getTrainerById,
    updateTrainer,
    deleteTrainer,
    updateTrainerStatus
}