const express = require("express");
const {
    registerUser,
    loginUser,
    refreshToken,
    googleAuth,
    completeGoogleRegistration,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/google", googleAuth);
router.post("/google/complete-registration", completeGoogleRegistration);
router.post("/refresh-token", refreshToken);

module.exports = router;