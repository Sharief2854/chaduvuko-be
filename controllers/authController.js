const User = require("../models/User");
const Batch = require("../models/Batch");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");


const registerUser = async (
    req,
    res
) => {
    try {
        const { name, password, batchId } =
            req.body;

        if (
            !name ||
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
                    "Please verify email first",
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
                    "Verification token expired",
            });
        }

        if (
            decoded.purpose !==
            "register"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid verification token",
            });
        }

        const existingUser =
            await User.findOne({
                email:
                    decoded.email,
            });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message:
                    "User already registered",
            });
        }
        
        // hash the password
        const hashedPassword =await bcrypt.hash(password,10);

        const user =
            await User.create({
                name,
                email:
                    decoded.email,
                password:
                    hashedPassword,
                role: "student",
            });

        // Link to batch if provided
        if (batchId) {
            const batch = await Batch.findOne({
                _id: batchId,
                isActive: true,
                status: { $in: ["upcoming", "active"] },
            });
            if (batch) {
                // Check capacity
                if (!batch.maxStudents || batch.students.length < batch.maxStudents) {
                    user.batch = batch._id;
                    await user.save();
                    batch.students.push(user._id);
                    await batch.save();
                }
            }
        }

        res.clearCookie(
            "verificationToken"
        );

        return res.status(201).json({
            success: true,
            message:
                "Registration successful",
            user: {
                id: user._id,
                name:
                    user.name,
                email:
                    user.email,
                role:
                    user.role,
            },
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



const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        console.log(email,password);
        // Check User
        
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid Email or Password",
            });
        }

        // Compare Password
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Invalid Email or Password",
            });
        }

        // Access Token
        const accessToken = jwt.sign(
            {
                id: user._id,
                email: user.email,
                role:user.role
            },
            process.env.JWT_ACCESS_SECRET,
            {
                expiresIn: "15m",
            }
        );

        // Refresh Token
        const refreshToken = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_REFRESH_SECRET,
            {
                expiresIn: "7d",
            }
        );

        // Store Refresh Token in Cookie
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: false, // true in production with HTTPS
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.status(200).json({
            success: true,
            message: "Login Successful",
            accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            },
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
};


const refreshToken = async (
    req,
    res
) => {
    try {
        const refreshToken =
            req.cookies.refreshToken;

        if (!refreshToken) {
            return res.status(401).json({
                success: false,
                message:
                    "Refresh token missing",
            });
        }

        const decoded =
            jwt.verify(
                refreshToken,
                process.env.JWT_REFRESH_SECRET
            );

        const accessToken =
            jwt.sign(
                {
                    id: decoded.id,
                    role: decoded.role,
                },
                process.env.JWT_ACCESS_SECRET,
                {
                    expiresIn: "15m",
                }
            );

        return res.status(200).json({
            success: true,
            accessToken,
        });
    } catch (error) {
        return res.status(401).json({
            success: false,
            message:
                "Invalid refresh token",
        });
    }
};




module.exports = {
    loginUser,
    registerUser,
    refreshToken
};

