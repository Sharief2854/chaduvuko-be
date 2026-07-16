const User = require("../models/User");
const sendEmail = require("../config/mail");
const Otp = require("../models/OtpModel");
const jwt = require("jsonwebtoken");



const sendOtp = async (
    req,
    res
) => {
    try {
        const { email } =
            req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message:
                    "Email is required",
            });
        }

        const existingUser =
            await User.findOne({
                email,
            });

        if (
            req.purpose ===
            "register"
        ) {
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Email already registered",
                });
            }
        }

        if (
            req.purpose ===
            "forgot-password"
        ) {
            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message:
                        "User not found",
                });
            }
        }

        const otp =
            Math.floor(
                100000 +
                Math.random() *
                900000
            ).toString();

        await Otp.deleteMany({
            email,
            purpose:
                req.purpose,
        });

        await Otp.create({
            email,
            otp,
            purpose:
                req.purpose,
            expiresAt:
                new Date(
                    Date.now() +
                    5 *
                    60 *
                    1000
                ),
        });

        await sendEmail(
            email,
            otp
        );

        return res.status(200).json({
            success: true,
            message:
                "OTP sent successfully",
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message:
                "Server Error",
        });
    }
};



const verifyOtpController = async (
    req,
    res
) => {
    try {
        const { email, otp } =
            req.body;

        const otpVerify =
            await Otp.findOne({
                email,
                otp,
                purpose: req.purpose,
            });

        if (!otpVerify) {
            return res.status(400).json({
                success: false,
                message: "Invalid OTP",
            });
        }

        if (
            otpVerify.expiresAt <
            new Date()
        ) {
            await Otp.deleteOne({
                _id: otpVerify._id,
            });

            return res.status(400).json({
                success: false,
                message: "OTP expired",
            });
        }

        
        const verificationToken =
            jwt.sign(
                {
                    email,
                    verified: true,
                    purpose:req.purpose
                },
                process.env.JWT_ACCESS_SECRET,
                {
                    expiresIn: "10m",
                }
            );

        res.cookie(
            "verificationToken",
            verificationToken,
            {
                httpOnly: true,
                secure:false,
                sameSite: "lax",
                maxAge:
                    10 *
                    60 *
                    1000,
            }
        );

        await Otp.deleteOne({
            _id: otpVerify._id,
        });

        return res.status(200).json({
            success: true,
            message:
                "Email verified successfully",
        });
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
};

module.exports = {
    sendOtp,
    verifyOtpController
};