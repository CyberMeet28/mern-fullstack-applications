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
const jobRoutes = require("./routes/jobRoutes");
const recipeRoutes = require("./routes/recipeRoutes");
const userRoutes = require("./routes/userRoutes");
const providerRoutes = require("./routes/providerRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const { router: linkRoutes, handleRedirect } = require("./routes/linkRoutes");
const jobPortalRoutes = require("./routes/jobPortalRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
const boardRoutes = require("./routes/boardRoutes");
const foodRoutes = require("./routes/foodRoutes");
const socialRoutes = require("./routes/socialRoutes");
const { initRedis } = require("./config/redis");
const { startReminderScheduler } = require("./services/reminderService");
const Board = require("./models/Board");
const FoodOrder = require("./models/FoodOrder");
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

app.use(cors({   origin: [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://12zqttfz-5173.inc1.devtunnels.ms"
  ],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
 }));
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

const groupMembers = new Map();

const getGroupMembersList = (groupId) => {
    const membersMap = groupMembers.get(groupId);
    if (!membersMap) return [];
    return Array.from(new Set(Array.from(membersMap.values()).map(m => m.username)));
};

const leaveCurrentGroup = (socket) => {
    const prevGroupId = socket.data.groupId;
    if (!prevGroupId) return;

    socket.leave(prevGroupId);
    const membersMap = groupMembers.get(prevGroupId);
    if (membersMap) {
        membersMap.delete(socket.id);
        if (membersMap.size === 0) {
            groupMembers.delete(prevGroupId);
        }
    }

    if (socket.data.username) {
        socket.to(prevGroupId).emit("chat:stop_typing", {
            groupId: prevGroupId,
            username: socket.data.username
        });
    }

    io.to(prevGroupId).emit("chat:members", {
        groupId: prevGroupId,
        members: getGroupMembersList(prevGroupId)
    });

    socket.data.groupId = null;
};

io.on("connection", (socket) => {
    if (socket.user?.id) {
        socket.join(`user:${socket.user.id}`);
    }
    socket.on("chat:join", (payload, callback) => {
        const groupId = payload?.groupId ? String(payload.groupId) : "";
        const username = String(payload?.username || "").trim();

        if (!groupId || !mongoose.Types.ObjectId.isValid(groupId) || username.length < 2) {
            if (typeof callback === "function") {
                callback({ error: "Valid group and username are required" });
            }
            return;
        }

        leaveCurrentGroup(socket);

        socket.join(groupId);
        socket.data.groupId = groupId;
        socket.data.username = username;

        if (!groupMembers.has(groupId)) {
            groupMembers.set(groupId, new Map());
        }
        groupMembers.get(groupId).set(socket.id, {
            userId: socket.user.id,
            username
        });

        const members = getGroupMembersList(groupId);
        io.to(groupId).emit("chat:members", { groupId, members });

        if (typeof callback === "function") {
            callback({ ok: true, members });
        }
    });

    socket.on("chat:typing", (payload) => {
        const groupId = payload?.groupId ? String(payload.groupId) : "";
        const username = String(payload?.username || "").trim();
        if (!groupId || !username) return;
        socket.to(groupId).emit("chat:typing", { groupId, username });
    });

    socket.on("chat:stop_typing", (payload) => {
        const groupId = payload?.groupId ? String(payload.groupId) : "";
        const username = String(payload?.username || "").trim();
        if (!groupId || !username) return;
        socket.to(groupId).emit("chat:stop_typing", { groupId, username });
    });

    socket.on("chat:send", async (payload, callback) => {
        try {
            const username = String(payload?.username || "").trim();
            const text = String(payload?.text || "").trim();
            const groupId = payload?.groupId ? String(payload.groupId) : null;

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

            if (groupId && !mongoose.Types.ObjectId.isValid(groupId)) {
                if (typeof callback === "function") {
                    callback({ error: "Invalid group ID" });
                }
                return;
            }

            const saved = await Message.create({
                user: socket.user.id,
                group: groupId,
                username,
                text
            });

            if (groupId) {
                io.to(groupId).emit("chat:message", saved);
                socket.to(groupId).emit("chat:stop_typing", { groupId, username });
            } else {
                io.emit("chat:message", saved);
            }

            if (typeof callback === "function") {
                callback({ ok: true, message: saved });
            }
        } catch (err) {
            if (typeof callback === "function") {
                callback({ error: err.message || "Failed to send message" });
            }
        }
    });

    socket.on("board:join", async (payload, callback) => {
        try {
            const boardId = payload?.boardId ? String(payload.boardId) : "";
            if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
                if (typeof callback === "function") callback({ error: "Invalid board ID" });
                return;
            }

            const board = await Board.findById(boardId).select("ownerId members");
            if (!board) {
                if (typeof callback === "function") callback({ error: "Board not found" });
                return;
            }

            const isMember =
                board.ownerId.toString() === socket.user.id ||
                (board.members || []).some(m => m.userId.toString() === socket.user.id);

            if (!isMember) {
                if (typeof callback === "function") callback({ error: "Not authorized for this board" });
                return;
            }

            if (socket.data.boardRoom) {
                socket.leave(socket.data.boardRoom);
            }
            const room = `board:${boardId}`;
            socket.join(room);
            socket.data.boardRoom = room;
            if (typeof callback === "function") callback({ ok: true });
        } catch (err) {
            if (typeof callback === "function") callback({ error: err.message });
        }
    });

    socket.on("food:join", async (payload, callback) => {
        try {
            const orderId = payload?.orderId ? String(payload.orderId) : "";
            if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
                if (typeof callback === "function") callback({ error: "Invalid order ID" });
                return;
            }

            const order = await FoodOrder.findById(orderId)
                .populate("restaurantId", "ownerId")
                .populate("riderId", "userId");

            if (!order) {
                if (typeof callback === "function") callback({ error: "Order not found" });
                return;
            }

            const isAuthorized =
                order.customerId.toString() === socket.user.id ||
                order.restaurantId?.ownerId?.toString() === socket.user.id ||
                order.riderId?.userId?.toString() === socket.user.id;

            if (!isAuthorized) {
                if (typeof callback === "function") callback({ error: "Not authorized to track this order" });
                return;
            }

            socket.join(`food_order:${orderId}`);
            if (typeof callback === "function") callback({ ok: true });
        } catch (err) {
            if (typeof callback === "function") callback({ error: err.message });
        }
    });

    socket.on("disconnect", () => {
        leaveCurrentGroup(socket);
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
app.use("/api/jobs", jobRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/users", userRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/links", linkRoutes);
app.use("/api/portal", jobPortalRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/food", foodRoutes);
app.use("/api/social", socialRoutes);
app.use("/api", boardRoutes);

app.get("/", (req, res) => {
    res.send("Backend is working");
});

app.get("/s/:code", handleRedirect);
app.get("/:code", handleRedirect);

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected");

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            startReminderScheduler();
            initRedis();
        });
    })
    .catch(err => console.log(err.message));
