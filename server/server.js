const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

require("dotenv").config();

const todoRoutes = require("./routes/todoRoutes");
const authRoutes = require("./routes/authRoutes");
const postRoutes = require("./routes/postRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const expenseRoutes = require("./routes/expenseRoutes");
const noteRoutes = require("./routes/noteRoutes");
const contactRoutes = require("./routes/contactRoutes");
const profileRoutes = require("./routes/profileRoutes");
const studentRoutes = require("./routes/studentRoutes");
const chatRoutes = require("./routes/chatRoutes");
const libraryRoutes = require("./routes/libraryRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const eventRoutes = require("./routes/eventRoutes");
const quizRoutes = require("./routes/quizRoutes");
const Message = require("./models/Message");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const corsOriginValidator = (origin, callback) => {
    if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
};

app.use(cors({ origin: corsOriginValidator }));
app.use(express.json());

const uploadsDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

app.use("/uploads", express.static(uploadsDir));

// Socket.IO setup sharing the same HTTP server
const io = new Server(server, {
    cors: {
        origin: corsOriginValidator,
        methods: ["GET", "POST"]
    }
});

app.set("io", io);

io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
        return next(new Error("Authentication required"));
    }

    try {
        socket.user = jwt.verify(token, process.env.JWT_SECRET);
        return next();
    } catch (err) {
        return next(new Error("Invalid authentication token"));
    }
});

io.on("connection", (socket) => {
    socket.on("chat:send", async (payload, callback) => {
        try {
            const username = String(payload?.username || "").trim();
            const text = String(payload?.text || "").trim();

            if (!username || username.length < 2 || username.length > 40) {
                if (typeof callback === "function") {
                    callback({ error: "Username must be 2 to 40 characters" });
                }
                return;
            }

            if (!text || text.length > 1000) {
                if (typeof callback === "function") {
                    callback({ error: "Message must be 1 to 1000 characters" });
                }
                return;
            }

            const saved = await Message.create({
                user: socket.user.id,
                username,
                text
            });

            io.emit("chat:message", saved);

            if (typeof callback === "function") {
                callback({ ok: true, message: saved });
            }
        } catch (err) {
            if (typeof callback === "function") {
                callback({ error: err.message || "Failed to send message" });
            }
        }
    });
});

app.use("/api/todos", todoRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/library", libraryRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/quiz", quizRoutes);

app.get("/", (req, res) => {
    res.send("Backend is working");
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected");

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch(err => console.log(err.message));
