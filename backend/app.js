
const express = require("express");
const cors = require("cors");

const app = express();

// Import routes
const authRoutes = require("./routes/authRoutes");
const itemRoutes = require("./routes/itemRoutes");
const lendingRoutes = require("./routes/lendingRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: (origin, callback) => !origin || allowedOrigins.includes(origin) ? callback(null, true) : callback(new Error("Origin is not allowed")) }));
app.use(express.json({ limit: "32kb" }));

// Main API routes
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/lendings", lendingRoutes);
app.use("/api/notifications", notificationRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("WhoHasIt Backend is Running!");
});

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status === 413 ? 413 : 400;
    console.error("Request rejected:", error.message);
    res.status(status).json({ message: status === 413 ? "This request is too large." : "This request could not be processed." });
});

module.exports = app;
