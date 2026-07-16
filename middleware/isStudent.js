const jwt = require("jsonwebtoken");

const isStudent = (req, res, next) => {
    try {
        const authHeader =
            req.headers.authorization;
        if (
            !authHeader ||
            !authHeader.startsWith("Bearer ")
        ) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const token =
            authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_ACCESS_SECRET
        );


        if (decoded.role !== "student") {
            return res.status(403).json({
                success: false,
                message:
                    "Access denied. student only.",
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

module.exports = isStudent;