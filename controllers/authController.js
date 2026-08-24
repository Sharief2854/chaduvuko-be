const User = require("../models/User");
const Batch = require("../models/Batch");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);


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

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        // Check User
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid Email or Password",
            });
        }

        // Check if user has no password set (registered via Google)
        if (!user.password) {
            return res.status(400).json({
                success: false,
                message: "This account was registered with Google. Please use 'Continue with Google' to sign in.",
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





const googleAuth = async (req, res) => {
    try {
        const { credential, password, batchId } = req.body;

        if (!credential) {
            return res.status(400).json({
                success: false,
                message: "Google credential token is required",
            });
        }

        // Verify the ID Token with Google
        let payload;
        try {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID,
            });
            payload = ticket.getPayload();
        } catch (verificationError) {
            console.error("Google token verification failed:", verificationError.message);
            return res.status(401).json({
                success: false,
                message: "Invalid or expired Google token",
            });
        }

        const { email, name, picture, sub } = payload;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Google account does not contain a verified email address",
            });
        }

        // Find existing user by email
        let user = await User.findOne({ email: email.toLowerCase() });

        if (user) {
            // Existing user: Link Google ID and Avatar if needed
            let updated = false;
            if (!user.googleId) {
                user.googleId = sub;
                user.authProvider = user.authProvider || "google";
                updated = true;
            }
            if (!user.avatar && picture) {
                user.avatar = picture;
                updated = true;
            }
            if (updated) {
                await user.save();
            }

            // Issue tokens for existing user
            const accessToken = jwt.sign(
                {
                    id: user._id,
                    email: user.email,
                    role: user.role,
                },
                process.env.JWT_ACCESS_SECRET,
                {
                    expiresIn: "15m",
                }
            );

            const refreshToken = jwt.sign(
                {
                    id: user._id,
                    role: user.role,
                },
                process.env.JWT_REFRESH_SECRET,
                {
                    expiresIn: "7d",
                }
            );

            res.cookie("refreshToken", refreshToken, {
                httpOnly: true,
                secure: false,
                sameSite: "strict",
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });

            return res.status(200).json({
                success: true,
                requiresPassword: false,
                message: "Google login successful!",
                accessToken,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    avatar: user.avatar,
                },
            });
        }

        // User is NEW. If password is not yet provided, return registration token to prompt password
        if (!password) {
            const googleRegistrationToken = jwt.sign(
                {
                    email: email.toLowerCase(),
                    name: name || "Student",
                    picture: picture || null,
                    sub,
                    purpose: "google_register",
                },
                process.env.JWT_ACCESS_SECRET,
                {
                    expiresIn: "10m",
                }
            );

            return res.status(200).json({
                success: true,
                requiresPassword: true,
                googleRegistrationToken,
                googleUser: {
                    name: name || "Student",
                    email: email.toLowerCase(),
                    picture: picture || null,
                },
            });
        }

        // If password was already provided, create user immediately
        const hashedPassword = await bcrypt.hash(password, 10);

        user = await User.create({
            name: name || "Student",
            email: email.toLowerCase(),
            password: hashedPassword,
            role: "student",
            avatar: picture || null,
            googleId: sub,
            authProvider: "google",
        });

        // Link batch if provided
        if (batchId) {
            const batch = await Batch.findOne({
                _id: batchId,
                isActive: true,
                status: { $in: ["upcoming", "active"] },
            });

            if (batch && (!batch.maxStudents || batch.students.length < batch.maxStudents)) {
                batch.students.push(user._id);
                await batch.save();
                user.batch = batch._id;
                await user.save();
            }
        }

        const accessToken = jwt.sign(
            {
                id: user._id,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_ACCESS_SECRET,
            {
                expiresIn: "15m",
            }
        );

        const refreshToken = jwt.sign(
            {
                id: user._id,
                role: user.role,
            },
            process.env.JWT_REFRESH_SECRET,
            {
                expiresIn: "7d",
            }
        );

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
            success: true,
            requiresPassword: false,
            message: "Account created successfully with Google and password!",
            accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
            },
        });
    } catch (error) {
        console.error("Google Auth Error:", error);
        return res.status(500).json({
            success: false,
            message: "Google authentication failed on server",
        });
    }
};

const completeGoogleRegistration = async (req, res) => {
    try {
        const { googleRegistrationToken, password, batchId } = req.body;

        if (!googleRegistrationToken) {
            return res.status(400).json({
                success: false,
                message: "Google registration token is required",
            });
        }

        if (!password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long",
            });
        }

        let decoded;
        try {
            decoded = jwt.verify(googleRegistrationToken, process.env.JWT_ACCESS_SECRET);
        } catch (jwtErr) {
            return res.status(401).json({
                success: false,
                message: "Google registration session expired. Please sign in with Google again.",
            });
        }

        if (decoded.purpose !== "google_register") {
            return res.status(400).json({
                success: false,
                message: "Invalid registration token purpose",
            });
        }

        const { email, name, picture, sub } = decoded;

        // Check if user already registered in the meantime
        let user = await User.findOne({ email: email.toLowerCase() });

        if (user) {
            const hashedPassword = await bcrypt.hash(password, 10);
            user.password = hashedPassword;
            user.googleId = sub;
            user.authProvider = "google";
            if (!user.avatar && picture) user.avatar = picture;
            await user.save();
        } else {
            const hashedPassword = await bcrypt.hash(password, 10);
            user = await User.create({
                name: name || "Student",
                email: email.toLowerCase(),
                password: hashedPassword,
                role: "student",
                avatar: picture || null,
                googleId: sub,
                authProvider: "google",
            });

            if (batchId) {
                const batch = await Batch.findOne({
                    _id: batchId,
                    isActive: true,
                    status: { $in: ["upcoming", "active"] },
                });

                if (batch && (!batch.maxStudents || batch.students.length < batch.maxStudents)) {
                    batch.students.push(user._id);
                    await batch.save();
                    user.batch = batch._id;
                    await user.save();
                }
            }
        }

        const accessToken = jwt.sign(
            {
                id: user._id,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_ACCESS_SECRET,
            {
                expiresIn: "15m",
            }
        );

        const refreshToken = jwt.sign(
            {
                id: user._id,
                role: user.role,
            },
            process.env.JWT_REFRESH_SECRET,
            {
                expiresIn: "7d",
            }
        );

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
            success: true,
            message: "Account registered successfully!",
            accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
            },
        });
    } catch (error) {
        console.error("Complete Google Registration Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to complete Google registration",
        });
    }
};

module.exports = {
    loginUser,
    registerUser,
    refreshToken,
    googleAuth,
    completeGoogleRegistration,
};



