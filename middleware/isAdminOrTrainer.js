const jwt = require("jsonwebtoken");

const isAdminOrTrainer = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized. Please login.",
            });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

        // ✅ CORRECT - Using && (AND) instead of || (OR)
        if (decoded.role !== "admin" && decoded.role !== "trainer") {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admin or Trainer role required.",
            });
        }

        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid Token",
        });
    }
};

module.exports = isAdminOrTrainer;