const express = require("express");
const { sendOtp, verifyOtpController } = require("../controllers/OtpController");
const resetPassword = require("../controllers/forgotPasswordController");

const router = express.Router();

router.post("/send-otp", (req, res, next) => { req.purpose = "forgot-password"; next() } , sendOtp);
router.post("/verify-otp", (req, res, next) => { req.purpose = "forgot-password"; next() },verifyOtpController);

router.post("/reset-password",resetPassword);

module.exports = router;