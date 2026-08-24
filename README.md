# 🚀 Chaduvuko LMS - Backend API Engine

The robust, scalable Node.js & Express RESTful API backend powering the **Chaduvuko Learning Management System (LMS)**. Features multi-role authentication (Admin, Trainer, Student), sequential course unlocking, Excel/Sheets task ingestion, real-time code execution proxies, and Google Gemini AI services (ATS Audit, Job Description tailoring, AI quiz generator).

---

## 🛠️ Tech Stack & Architecture

- **Runtime:** Node.js (v18+)
- **Framework:** Express.js (v5)
- **Database:** MongoDB with Mongoose ODM (v9)
- **Authentication:** JWT (JSON Web Tokens) with Cookie Parser & Role-based Middleware
- **AI Integration:** Google Gemini API (`@google/genai` v2.18.0) with automated fallback cascades (`gemini-flash-latest`, `gemini-3.5-flash`, etc.)
- **File Handling & Excel Parsing:** Multer & SheetJS (`xlsx`)
- **Email Delivery:** Nodemailer (SMTP OTP & password reset)
- **Security & Utilities:** `bcrypt`/`bcryptjs`, `cors`, `dotenv`

---

## 📁 Directory Structure

```
chaduvuko-be/
├── config/
│   └── db.js                        # MongoDB connection configuration
├── controllers/
│   ├── adminController.js           # Admin oversight & system moderation
│   ├── aiController.js              # Google Gemini AI services (ATS, JD tailor, Quiz)
│   ├── authController.js            # User signup, login, JWT issuance, logout
│   ├── batchController.js           # Batch scheduling & assignment
│   ├── courseController.js          # Course CRUD operations
│   ├── forgotPasswordController.js  # Password reset flow
│   ├── otpController.js             # Email OTP verification
│   ├── questionController.js        # MCQ quiz question CRUD
│   ├── quizController.js            # Topic quiz configuration
│   ├── studentAnalyticsController.js# Student performance metrics & completion tracking
│   ├── studentController.js         # Student course progress & enrollment
│   ├── studentDashboardController.js# Student dashboard data aggregation
│   ├── studentProfileController.js  # Student user profiles & settings
│   ├── studentQuizController.js     # Quiz submission & 70%+ score threshold validation
│   ├── studentStandaloneQuizController.js # Access-code protected standalone quizzes
│   ├── studentTaskController.js     # Student task submissions (GitHub / Vercel URLs)
│   ├── topicController.js           # Course topic management & video attachments
│   ├── trainerDashboardController.js# Trainer metrics, batch status & pending grading
│   ├── trainerProfileController.js  # Trainer user profiles
│   ├── trainerStandaloneQuizController.js # Standalone quiz creation & code generation
│   ├── trainerStudentReportController.js  # Batch-wide student progress reporting
│   └── trainerTaskController.js     # Custom form creation & Excel task imports
├── middleware/
│   ├── isAdmin.js                   # Verifies Admin role JWT
│   ├── isStudent.js                 # Verifies Student role JWT
│   ├── isTrainer.js                 # Verifies Trainer role JWT
│   └── upload.js                    # Multer file upload handler
├── models/
│   ├── Admin.js                     # Admin accounts
│   ├── Batch.js                     # Batch definitions & trainer mappings
│   ├── Course.js                    # Course schemas & metadata
│   ├── Otp.js                       # OTP expiration schemas
│   ├── Question.js                  # Quiz questions & options
│   ├── Quiz.js                      # Quiz settings & benchmarks
│   ├── QuizAttempt.js               # Historical quiz scores & time logs
│   ├── StandaloneQuiz.js            # Standalone quizzes & access tokens
│   ├── StandaloneQuizAttempt.js     # Standalone quiz submissions
│   ├── Student.js                   # Student user schema & enrolled courses
│   ├── StudentProgress.js           # Sequential topic unlock status (70%+ rule)
│   ├── Task.js                      # Trainer assigned tasks & custom fields
│   ├── TaskSubmission.js            # Student project submissions & grading status
│   ├── Topic.js                     # Topic schema with video URLs
│   └── Trainer.js                   # Trainer user schema
├── routes/
│   ├── AdminRoutes.js               # /api/admin/*
│   ├── aiRoutes.js                  # /api/ai/* (ATS Audit, JD Tailoring, Quiz Gen)
│   ├── authRoutes.js                # /api/auth/*
│   ├── batchRoutes.js               # /api/trainer/batches/*
│   ├── courseRoutes.js              # /api/trainer/course/*
│   ├── ForgotPasswordRoutes.js      # /api/auth/forgot-password/*
│   ├── OtpRoutes.js                 # /api/otp/*
│   ├── publicBatchRoutes.js         # /api/batches/*
│   ├── publicTaskRoutes.js          # /api/tasks/*
│   ├── questionRoutes.js            # /api/trainer/topics/quiz/questions/*
│   ├── quizRoutes.js                # /api/trainer/topics/quiz/*
│   ├── studentAnalyticsRoutes.js    # /api/student/analytics/*
│   ├── studentDashboardRoutes.js    # /api/student/dashboard/*
│   ├── studentProfileRoutes.js      # /api/student/profile/*
│   ├── studentRoutes.js             # /api/student/courses/*
│   ├── studentStandaloneQuizRoutes.js # /api/student/standalone/*
│   ├── studentTaskRoutes.js         # /api/student/tasks/*
│   ├── topicRoutes.js               # /api/trainer/topics/*
│   ├── trainerDashboardRoutes.js    # /api/trainer/dashboard/*
│   ├── trainerProfileRoutes.js      # /api/trainer/profile/*
│   ├── trainerStandaloneQuizRoutes.js # /api/trainer/standalone/*
│   ├── trainerStudentReportRoutes.js  # /api/trainer/reports/*
│   └── trainerTaskRoutes.js         # /api/trainer/tasks/*
├── services/
│   └── geminiService.js             # Resilient Google Gemini AI cascade engine
├── uploads/                         # Statically served user avatars & assets
├── index.js                         # Application entry point & route mounting
└── package.json                     # Backend dependencies and scripts
```

---

## ⚙️ Environment Variables Setup

Create a `.env` file in the `chaduvuko-be` root directory with the following configuration:

```env
# Server Port
PORT=5000

# Database Connection
MONGO_URI=mongodb://localhost:27017/chaduvuko
# OR MongoDB Atlas:
# MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/chaduvuko?retryWrites=true&w=majority

# JWT Authentication Secret
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# Google Gemini AI API Key
GEMINI_API_KEY=your_google_gemini_api_key_here

# Frontend Client URL (For CORS whitelist)
FRONTEND_URL=http://localhost:5173

# Email SMTP Credentials (Nodemailer)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run in Development Mode (with hot-reload via nodemon)
```bash
npm run dev
```

### 3. Run in Production Mode
```bash
npm start
```

The server will start listening at `http://localhost:5000` (or the configured `PORT`).

---

## 📡 API Endpoint Overview

### 🔐 Authentication & Accounts (`/api/auth`)
- `POST /api/auth/register` — Register a new student/trainer account
- `POST /api/auth/login` — User login & JWT issuance
- `POST /api/auth/logout` — Invalidate user session
- `POST /api/otp/send` — Send email OTP verification code
- `POST /api/otp/verify` — Validate OTP token
- `POST /api/auth/forgot-password/request` — Initiate password reset
- `POST /api/auth/forgot-password/reset` — Set new password with token

---

### 🤖 Gemini AI Engine (`/api/ai`)
- `POST /api/ai/resume/ats-audit` — Complete ATS compatibility scan (returns 0–100 score, AI verdict, missing keywords, and section instructions)
- `POST /api/ai/resume/tailor-jd` — Extracts keywords, customizes role summary, and tailors project bullet points for a specific Job Description
- `POST /api/ai/resume/summary` — Generates role-based executive resume summaries
- `POST /api/ai/resume/enhance-bullet` — Enhances achievement bullet points with quantifiable metrics
- `POST /api/ai/quiz/generate` — Auto-generates MCQ quiz questions for course topics
- `POST /api/ai/code/explain` — Explains source code snippets and algorithms

---

### 👨‍🎓 Student Endpoints (`/api/student`)
- `GET /api/student/dashboard` — Aggregated course progress, pending quizzes & submissions
- `GET /api/student/courses` — Enrolled course list & overall topic completion %
- `POST /api/student/courses/:courseId/topics/:topicId/quiz/submit` — Submit quiz (Validates 70%+ passing benchmark to unlock subsequent topic)
- `GET /api/student/tasks` — List of assigned practical tasks
- `POST /api/student/tasks/:taskId/submit` — Submit GitHub repo URL & live deployment URL
- `GET /api/student/analytics` — Detailed performance & quiz attempt breakdown
- `GET /api/student/profile` / `PUT /api/student/profile` — View/update profile & avatar

---

### 👨‍🏫 Trainer Endpoints (`/api/trainer`)
- `GET /api/trainer/dashboard` — Batch metrics, student counts, pending task reviews
- `POST /api/trainer/course` — Create and publish courses
- `POST /api/trainer/topics` — Add topic lessons with video URLs & sequential order
- `POST /api/trainer/topics/quiz` — Configure MCQ quizzes & passing criteria
- `POST /api/trainer/tasks` — Create custom task submission forms
- `POST /api/trainer/tasks/import-excel` — Bulk-import student tasks directly from Excel/Sheets
- `POST /api/trainer/tasks/submissions/:id/grade` — Grade submission with feedback & toggle Public Showcase approval

---

### 🛡️ Admin Endpoints (`/api/admin`)
- `GET /api/admin/users` — Manage and moderate Student, Trainer, and Admin accounts
- `GET /api/admin/system-stats` — Platform-wide metrics, active batches, and course analytics
- `PATCH /api/admin/showcase/:id/moderate` — System-wide capstone moderation

---

## 🔒 Security & Best Practices

- **Strict Role-Based Access Control (RBAC):** Middleware checks prevent privilege escalation between students, trainers, and admins.
- **Fail-Safe AI Model Cascade:** The Gemini service sequentially falls back through active model tiers (`gemini-flash-latest`, `gemini-3.5-flash`, `gemini-3.1-flash-lite`, `gemini-3.7-flash`) to prevent rate-limit interruptions.
- **Cookie & Token Handling:** Supports both HTTP-only secure cookies and Bearer Authorization headers.

---

## 📄 License
MIT License. Developed for **Chaduvuko LMS Platform**.
