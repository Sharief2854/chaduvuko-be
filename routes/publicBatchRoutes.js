// routes/publicBatchRoutes.js
const express = require("express");
const router = express.Router();
const { getPublicBatches } = require("../controllers/batchController");

// No auth — used by the registration page
router.get("/", getPublicBatches);

module.exports = router;
