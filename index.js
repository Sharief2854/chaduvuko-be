require("dotenv").config();

const express = require("express");
const path = require("path");
const cors = require("cors");
const connectDB = require("./config/db");
const cookieParser = require("cookie-parser");
const isAdmin = require("./middleware/isAdmin");
const isTrainer = require("./middleware/isTrainer");
const isStudent = require("./middleware/isStudent");


const app = express();

// database 
connectDB(); 


const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://chaduvuko.vercel.app",
    process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            if (!origin) return callback(null, true);
            const normalizedOrigin = origin.replace(/\/$/, "");
            const isAllowed = allowedOrigins.some(
                (allowed) => allowed.replace(/\/$/, "") === normalizedOrigin
            );
            if (isAllowed) {
                return callback(null, true);
            }
            return callback(null, true);
        },
        credentials: true,
    })
);

app.use(cookieParser());
app.use(express.json());
app.use(
    "/uploads",
    express.static(
        path.join(__dirname, "uploads")
    )
);

// routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/otp", require("./routes/OtpRoutes"));
app.use("/api/auth/forgot-password", require("./routes/ForgotPasswordRoutes"));
app.use("/api/admin",isAdmin, require("./routes/AdminRoutes"));
app.use("/api/trainer/course", isTrainer, require("./routes/courseRoutes"));
app.use("/api/trainer/topics", isTrainer,require("./routes/topicRoutes"));
app.use("/api/trainer/topics/quiz", isTrainer, require("./routes/quizRoutes"));
app.use("/api/trainer/topics/quiz/questions", isTrainer, require("./routes/questionRoutes"));

app.use("/api/student/courses", isStudent,require("./routes/studentRoutes"));
app.use("/api/student/analytics", isStudent, require("./routes/studentAnalyticsRoutes"));

//standalone quizzes 
app.use("/api/trainer/standalone", require("./routes/trainerStandaloneQuizRoutes"));
app.use("/api/student/standalone", require("./routes/studentStandaloneQuizRoutes"));

app.use("/api/trainer", require("./routes/trainerStudentReportRoutes"));
app.use("/api/trainer", require("./routes/trainerDashboardRoutes"));

app.use("/api/student", require("./routes/studentDashboardRoutes"));
app.use("/api/student", require("./routes/studentProfileRoutes"));

app.use("/api/trainer", require("./routes/trainerProfileRoutes"));

// Batch management
app.use("/api/trainer/batches", isTrainer, require("./routes/batchRoutes"));
app.use("/api/batches", require("./routes/publicBatchRoutes"));

// Task Management
app.use("/api/trainer/tasks", require("./routes/trainerTaskRoutes"));
app.use("/api/student/tasks", require("./routes/studentTaskRoutes"));
app.use("/api/tasks", require("./routes/publicTaskRoutes"));

// Gemini AI Routes
app.use("/api/ai", require("./routes/aiRoutes"));

app.get("/", (req, res) => {
    res.send("Server is running...");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});