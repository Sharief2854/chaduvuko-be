const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const resetPassword = async (
    req,
    res
) => {
    try {
        const {
            password,
        } = req.body;

        if (
            !password
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "All fields are required",
            });
        }


        const verificationToken =
            req.cookies
                .verificationToken;

        if (
            !verificationToken
        ) {
            return res.status(401).json({
                success: false,
                message:
                    "Please verify OTP first",
            });
        }

        let decoded;

        try {
            decoded =
                jwt.verify(
                    verificationToken,
                    process.env.JWT_ACCESS_SECRET
                );
        } catch (error) {
            return res.status(401).json({
                success: false,
                message:
                    "Reset token expired",
            });
        }

        if (
            decoded.purpose !==
            "forgot-password"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid reset token",
            });
        }

        const user =
            await User.findOne({
                email:
                    decoded.email,
            });

        if (!user) {
            return res.status(404).json({
                success: false,
                message:
                    "User not found",
            });
        }

        const hashedPassword =
            await bcrypt.hash(
                password,
                10
            );

        user.password =
            hashedPassword;

        await user.save();

        res.clearCookie(
            "verificationToken"
        );

        return res.status(200).json({
            success: true,
            message:
                "Password changed successfully",
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message:
                "Server Error",
        });
    }
};

module.exports = resetPassword;