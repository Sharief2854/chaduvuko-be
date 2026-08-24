const {
  generateSummary,
  enhanceBulletPoint,
  tailorResumeByJd,
  auditResumeAtsWithAi,
  generateQuizQuestions,
  explainCode,
} = require("../services/geminiService");

/**
 * POST /api/ai/resume/summary
 */
const handleGenerateSummary = async (req, res) => {
  try {
    const { targetRole, skills } = req.body;
    const summary = await generateSummary(targetRole, skills);

    return res.status(200).json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("AI Summary error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate AI summary",
    });
  }
};

/**
 * POST /api/ai/resume/enhance-bullet
 */
const handleEnhanceBullet = async (req, res) => {
  try {
    const { bulletText } = req.body;
    const enhancedText = await enhanceBulletPoint(bulletText);

    return res.status(200).json({
      success: true,
      enhancedText,
    });
  } catch (error) {
    console.error("AI Bullet enhancement error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to enhance bullet point",
    });
  }
};

/**
 * POST /api/ai/resume/tailor-jd
 */
const handleTailorResumeByJd = async (req, res) => {
  try {
    const { jobTitle, jobDescription, currentSkills } = req.body;
    const result = await tailorResumeByJd(jobTitle, jobDescription, currentSkills);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("AI JD tailoring error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to tailor resume by Job Description",
    });
  }
};

/**
 * POST /api/ai/resume/ats-audit
 */
const handleAtsAudit = async (req, res) => {
  try {
    const { resumeData } = req.body;
    const auditResult = await auditResumeAtsWithAi(resumeData);

    return res.status(200).json({
      success: true,
      data: auditResult,
    });
  } catch (error) {
    console.error("AI ATS Audit error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to perform AI ATS audit",
    });
  }
};

/**
 * POST /api/ai/quiz/generate
 */
const handleGenerateQuiz = async (req, res) => {
  try {
    const { topic, count, difficulty } = req.body;
    const questions = await generateQuizQuestions(topic, count, difficulty);

    return res.status(200).json({
      success: true,
      questions,
    });
  } catch (error) {
    console.error("AI Quiz generation error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate AI quiz questions",
    });
  }
};

/**
 * POST /api/ai/code/explain
 */
const handleExplainCode = async (req, res) => {
  try {
    const { code, language, problemContext } = req.body;
    const explanation = await explainCode(code, language, problemContext);

    return res.status(200).json({
      success: true,
      explanation,
    });
  } catch (error) {
    console.error("AI Code explanation error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to explain code",
    });
  }
};

module.exports = {
  handleGenerateSummary,
  handleEnhanceBullet,
  handleTailorResumeByJd,
  handleAtsAudit,
  generateQuizQuestions,
  explainCode,
  handleExplainCode
};
