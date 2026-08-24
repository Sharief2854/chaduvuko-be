const { GoogleGenAI } = require("@google/genai");

// Role-based professional summary templates for instant fallback generation
const ROLE_SUMMARY_TEMPLATES = {
  frontend: [
    "Motivated Frontend Developer with expertise in building responsive, user-centric web applications using React, HTML5, CSS3, and Material UI. Passionate about writing clean, maintainable code and delivering intuitive digital user experiences.",
    "Detail-oriented React Developer adept at translating UI/UX designs into pixel-perfect, scalable web interfaces. Experienced in state management, REST API integration, and modern frontend performance optimization.",
  ],
  backend: [
    "Backend Developer specialized in building robust RESTful APIs and server-side applications with Node.js, Express, and MongoDB. Strong focus on database architecture, authentication protocols, and scalable microservices.",
    "Results-driven Node.js Developer with experience designing secure database schemas, handling asynchronous API requests, and implementing JWT authentication workflows.",
  ],
  fullstack: [
    "Versatile Full Stack Web Developer skilled in the MERN stack (MongoDB, Express, React, Node.js). Proven track record of developing end-to-end web applications, integrating APIs, and managing database models.",
    "Enthusiastic Full Stack Engineer experienced in building full-lifecycle web applications. Proficient in React frontend state management and Node.js backend API architecture with strong problem-solving abilities.",
  ],
  default: [
    "Driven Tech Professional with a strong foundation in modern web development practices, problem-solving, and practical project execution. Eager to leverage technical skills in a dynamic software engineering team.",
  ],
};

/**
 * Initialize official Google GenAI SDK client
 */
const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";
  if (!apiKey || apiKey === "YOUR_API_KEY" || apiKey.length < 15) {
    return null;
  }
  try {
    return new GoogleGenAI({ apiKey });
  } catch (e) {
    console.error("Failed to initialize GoogleGenAI client:", e);
    return null;
  }
};

// Verified active Gemini models supporting JSON & generation
const GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
];

/**
 * Helper to call Gemini AI with model cascade
 */
const callGeminiContent = async (prompt, config = {}) => {
  const ai = getAiClient();
  if (!ai) {
    return null;
  }

  for (const modelName of GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config,
      });

      if (response && response.text) {
        return response.text.trim();
      }
    } catch (err) {
      console.warn(`[GeminiService] Model ${modelName} failed, attempting fallback...`, err.message || err);
    }
  }

  return null;
};

/**
 * Generate Professional Summary for Resume
 */
const generateSummary = async (targetRole = "Full Stack Web Developer", skills = []) => {
  const safeSkills = Array.isArray(skills) ? skills : [];
  const roleStr = (targetRole || "Full Stack Web Developer").toString();
  const prompt = `Write a concise 2-3 sentence ATS-friendly professional resume summary for a candidate targeting the role of "${roleStr}". Key skills include: ${safeSkills.join(", ")}. Make it compelling, professional, and clear without placeholders.`;

  try {
    const aiResult = await callGeminiContent(prompt);
    if (aiResult) return aiResult;
  } catch (e) {
    console.warn("[GeminiService] Live Gemini API call failed, using smart template:", e.message || e);
  }

  // Fallback Template Generator if GEMINI_API_KEY is not set yet
  const roleLower = roleStr.toLowerCase();
  const roleKey = roleLower.includes("front")
    ? "frontend"
    : roleLower.includes("back")
    ? "backend"
    : roleLower.includes("full")
    ? "fullstack"
    : "default";

  const options = ROLE_SUMMARY_TEMPLATES[roleKey] || ROLE_SUMMARY_TEMPLATES.default;
  const selectedTemplate = options[Math.floor(Math.random() * options.length)];
  const skillsText = safeSkills.length > 0 ? ` Proficient in ${safeSkills.slice(0, 4).join(", ")}.` : "";

  return `${selectedTemplate}${skillsText}`;
};

/**
 * Enhance Resume Bullet Point
 */
const enhanceBulletPoint = async (bulletText) => {
  const textStr = (bulletText || "").toString().trim();
  if (!textStr) return bulletText;

  const prompt = `Rewrite this resume bullet point to make it strong, action-oriented, and ATS-friendly: "${textStr}". Output ONLY the enhanced single bullet point sentence without introductory text or quotation marks.`;

  try {
    const aiResult = await callGeminiContent(prompt);
    if (aiResult) {
      return aiResult.replace(/^[-•*]\s*/, "").replace(/^["']|["']$/g, "").trim();
    }
  } catch (e) {
    console.warn("[GeminiService] Live Gemini API call failed, using verb enhancer:", e.message || e);
  }

  // Fallback Action Verb Enhancer
  let text = textStr;
  const actionVerbs = ["Engineered", "Developed", "Implemented", "Designed", "Built", "Architected", "Optimized"];
  const randomVerb = actionVerbs[Math.floor(Math.random() * actionVerbs.length)];

  if (!/^(Engineered|Developed|Implemented|Designed|Built|Architected|Created|Optimized|Spearheaded)/i.test(text)) {
    text = text.replace(/^(Made|Did|Worked on|Added|Used|Built|Created)/i, "").trim();
    text = `${randomVerb} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  }

  if (!text.endsWith(".")) {
    text += ".";
  }

  return text;
};

/**
 * Extract Tech Keywords from JD text for smart fallback matching
 */
const extractTechKeywordsFromJd = (jdText = "") => {
  const text = (jdText || "").toLowerCase();
  const catalog = [
    "python", "django", "flask", "fastapi", "rest apis", "restful apis",
    "postgresql", "mysql", "mongodb", "orm", "django orm", "sqlalchemy",
    "drf", "django rest framework", "jwt", "oauth", "docker", "aws",
    "redis", "celery", "kafka", "rabbitmq", "git", "github", "oop",
    "data structures", "unit testing", "ci/cd", "microservices"
  ];

  const extracted = [];
  catalog.forEach((term) => {
    if (text.includes(term)) {
      if (term === "python") extracted.push("Python");
      else if (term === "django") extracted.push("Django");
      else if (term === "flask") extracted.push("Flask");
      else if (term === "fastapi") extracted.push("FastAPI");
      else if (term.includes("rest api")) extracted.push("REST APIs");
      else if (term === "postgresql") extracted.push("PostgreSQL");
      else if (term === "mysql") extracted.push("MySQL");
      else if (term === "mongodb") extracted.push("MongoDB");
      else if (term === "django orm") extracted.push("Django ORM");
      else if (term === "sqlalchemy") extracted.push("SQLAlchemy");
      else if (term === "jwt") extracted.push("JWT Authentication");
      else if (term === "docker") extracted.push("Docker");
      else if (term === "aws") extracted.push("AWS Cloud");
      else if (term === "redis") extracted.push("Redis");
      else if (term === "celery") extracted.push("Celery");
      else if (term === "git" || term === "github") extracted.push("Git / GitHub");
      else if (term === "oop") extracted.push("OOP Principles");
      else if (term === "microservices") extracted.push("Microservices");
      else extracted.push(term.charAt(0).toUpperCase() + term.slice(1));
    }
  });

  return Array.from(new Set(extracted));
};

/**
 * Tailor Resume using Student's Target Job Description (JD)
 */
const tailorResumeByJd = async (jobTitle = "", jobDescription = "", currentSkills = []) => {
  const prompt = `You are a Senior Technical Recruiter & Resume Writer.
Analyze the following Target Job Title and Job Description provided by a candidate:

Target Job Title: "${jobTitle || "Software Engineer"}"
Job Description:
"""
${jobDescription}
"""

Candidate's Current Skills: ${Array.isArray(currentSkills) && currentSkills.length > 0 ? currentSkills.join(", ") : "Web Development, Software Engineering"}

INSTRUCTIONS:
1. "tailoredSummary": Write an impactful 2-3 sentence resume summary specifically for this candidate applying for this exact job description. You MUST explicitly mention the primary frameworks and technologies required in the JD (e.g., Python, Django/FastAPI, REST APIs, PostgreSQL/MySQL, ORM, JWT, Docker) and highlight backend/fullstack development strengths. Do NOT write generic fluff.
2. "extractedSkills": Extract 8-10 precise technical skills directly from the Required Skills and Good to Have sections of the JD.
3. "suggestedTitle": Standardize the job title to match the JD (e.g. "Python Developer" or "Python Backend Engineer").
4. "projectKeywords": Provide 3 concise technical achievement bullet points suitable for resume project descriptions for this JD.

OUTPUT FORMAT: Return ONLY a valid JSON object strictly matching this schema:
{
  "tailoredSummary": "string",
  "extractedSkills": ["string"],
  "suggestedTitle": "string",
  "projectKeywords": "string"
}`;

  try {
    const rawJson = await callGeminiContent(prompt, {
      responseMimeType: "application/json",
    });
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (parsed.tailoredSummary && Array.isArray(parsed.extractedSkills)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("[GeminiService] Live JD tailoring failed:", err.message || err);
  }

  // High-Precision Fallback Keyword Extraction if AI key is pending or timing out
  const extractedFromJd = extractTechKeywordsFromJd(jobDescription);
  const combinedSkills = Array.from(new Set([...extractedFromJd, ...currentSkills]));
  const topSkillsStr = combinedSkills.slice(0, 5).join(", ") || "Python, Django, REST APIs, PostgreSQL";

  const resolvedTitle = jobTitle.trim() || (jobDescription.toLowerCase().includes("python") ? "Python Developer" : "Software Developer");

  return {
    tailoredSummary: `Results-driven ${resolvedTitle} with strong technical expertise in ${topSkillsStr}. Proven track record in designing scalable backend services, engineering RESTful APIs, and implementing database architectures in Agile environments.`,
    extractedSkills: combinedSkills.length >= 4 ? combinedSkills : ["Python", "Django", "FastAPI", "REST APIs", "PostgreSQL", "Django ORM", "JWT Authentication", "Git / GitHub"],
    suggestedTitle: resolvedTitle,
    projectKeywords: "Engineered scalable REST APIs with Django ORM; Integrated PostgreSQL database with optimized queries and JWT security; Deployed backend microservices with Docker and Git.",
  };
};

/**
 * Deep ATS Audit of Resume Data using Gemini AI with Actionable Instructions
 */
const auditResumeAtsWithAi = async (resumeData = {}) => {
  const prompt = `You are an expert ATS (Applicant Tracking System) Recruiter & Resume Evaluator.
Analyze this candidate resume draft in detail:

Candidate Name: "${resumeData.personalInfo?.fullName || "Candidate"}"
Target Role: "${resumeData.personalInfo?.title || "Full Stack Web Developer"}"
Summary: "${resumeData.summary || "None provided"}"
Skills: ${JSON.stringify(resumeData.skills || [])}
Projects: ${JSON.stringify(resumeData.projects || [])}
Experience: ${JSON.stringify(resumeData.experience || [])}
Education: ${JSON.stringify(resumeData.education || [])}

Calculate an exact ATS compatibility score (0-100) and generate clear, actionable AI instructions to help the student optimize their resume for tech job applications.

Return strictly a valid JSON object matching this schema:
{
  "score": 85,
  "verdict": "Strong Technical Profile • Top 15% Recruiter Match",
  "aiInstructions": [
    "Add quantifiable business metrics to Project #1 (e.g. 'Optimized MongoDB queries, reducing API latency by 35%').",
    "Include cloud deployment and containerization skills such as Docker, AWS EC2/S3, or CI/CD pipelines.",
    "Ensure your GitHub profile links to live running demos on Vercel or Netlify."
  ],
  "strengths": [
    "Comprehensive full-stack tech stack including React.js, Node.js, Express, and MongoDB",
    "Action-oriented project descriptions using strong technical action verbs",
    "Clean contact details with GitHub and LinkedIn URLs provided"
  ],
  "missingKeywords": [
    "Docker / Containerization",
    "AWS / Cloud Deployment",
    "Unit Testing (Jest/Mocha)",
    "CI/CD Pipelines"
  ],
  "breakdown": [
    { "category": "Contact & Online Presence", "score": 20, "max": 20, "status": "pass" },
    { "category": "Professional Summary Quality", "score": 15, "max": 15, "status": "pass" },
    { "category": "Technical Skills Depth", "score": 18, "max": 20, "status": "pass" },
    { "category": "Projects & Architecture", "score": 18, "max": 20, "status": "pass" },
    { "category": "Work Experience & Education", "score": 14, "max": 15, "status": "pass" }
  ]
}`;

  try {
    const rawJson = await callGeminiContent(prompt, {
      responseMimeType: "application/json",
    });
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (typeof parsed.score === "number" && Array.isArray(parsed.breakdown)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("[GeminiService] AI ATS audit failed:", err.message || err);
  }

  return null;
};

/**
 * Generate Structured Quiz MCQs for LMS (Structured JSON)
 */
const generateQuizQuestions = async (topic = "React.js", count = 5, difficulty = "medium") => {
  const prompt = `Generate ${count} multiple choice questions (MCQs) for an LMS quiz on the topic "${topic}" with difficulty level "${difficulty}".
  Each question MUST strictly follow this JSON array format:
  [
    {
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "explanation": "Brief explanation of why Option A is correct."
    }
  ]`;

  const rawJson = await callGeminiContent(prompt, {
    responseMimeType: "application/json",
  });

  if (rawJson) {
    return JSON.parse(rawJson);
  }

  return [];
};

/**
 * Explain or Debug Code Snippets for Student Compiler
 */
const explainCode = async (code, language = "javascript", problemContext = "") => {
  const prompt = `Analyze and explain the following ${language} code:
  \`\`\`${language}
  ${code}
  \`\`\`
  ${problemContext ? `Context/Error: ${problemContext}` : ""}
  Provide a concise summary of what the code does, any potential bugs or logical errors, and recommended optimizations.`;

  return (await callGeminiContent(prompt)) || "Code explanation service is ready. Add GEMINI_API_KEY in backend .env for AI analysis.";
};

module.exports = {
  generateSummary,
  enhanceBulletPoint,
  tailorResumeByJd,
  auditResumeAtsWithAi,
  generateQuizQuestions,
  explainCode,
};
