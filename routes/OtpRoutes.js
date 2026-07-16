const express = require("express");
const { sendOtp, verifyOtpController } = require("../controllers/OtpController");


const router = express.Router();

router.post("/send-otp", (req, res, next) => { req.purpose = "register"; next() } , sendOtp);
router.post("/verify-otp", (req, res, next) => { req.purpose = "register"; next() },verifyOtpController);


module.exports = router;