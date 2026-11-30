
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

const protect = async (req, res, next) => {
    try {
        let token;

        // Get token from Authorization header
        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer ")
        ) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return res.status(401).json({
                message: "Not authorized. Please login."
            });
        }

        // Invalid tokens are an authentication failure; database errors below are not.
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch {
            return res.status(401).json({ message: "Invalid or expired token" });
        }
        if (!decoded || !mongoose.isValidObjectId(decoded.id)) {
            return res.status(401).json({ message: "Invalid or expired token" });
        }

        // Find logged-in user
        const user = await User.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({ message: "Your session has ended. Please log in again." });
        }

        // Attach user details to request
        req.user = {
            id: user._id.toString(),
            name: user.name,
            email: user.email
        };

        next();

    } catch (error) {
        console.error("Authentication lookup failed:", error.message);
        return res.status(503).json({ message: "Authentication is temporarily unavailable. Please try again." });
    }
};

module.exports = protect;
