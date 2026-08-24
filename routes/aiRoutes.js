const express = require("express");
const router = express.Router();
const {
  handleGenerateSummary,
  handleEnhanceBullet,
  handleTailorResumeByJd,
  handleAtsAudit,
  generateQuizQuestions,
  handleExplainCode,
} = require("../controllers/aiController");

// Resume AI endpoints
router.post("/resume/summary", handleGenerateSummary);
router.post("/resume/enhance-bullet", handleEnhanceBullet);
router.post("/resume/tailor-jd", handleTailorResumeByJd);
router.post("/resume/ats-audit", handleAtsAudit);

// LMS Quiz AI endpoint
router.post("/quiz/generate", generateQuizQuestions);

// Code Explanation AI endpoint
router.post("/code/explain", handleExplainCode);

module.exports = router;
