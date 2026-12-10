const express = require("express");
const mongoose = require("mongoose");
const ChatGroup = require("../models/ChatGroup");
const Message = require("../models/Message");
const auth = require("../middleware/auth");

const router = express.Router();

const DEFAULT_GROUPS = [
    { name: "General", description: "Main group chat for everyone" },
    { name: "MERN Help", description: "Discuss MongoDB, Express, React & Node" },
    { name: "Projects", description: "Share updates and collaborate" }
];

const ensureDefaultGroups = async () => {
    const count = await ChatGroup.countDocuments();
    if (count === 0) {
        await ChatGroup.insertMany(DEFAULT_GROUPS);
    }
};

router.use(auth);

// GET /api/chat/groups -> List all chat groups (seeds default groups if empty)
router.get("/groups", async (req, res, next) => {
    try {
        await ensureDefaultGroups();
        const groups = await ChatGroup.find().sort({ createdAt: 1 });
        res.status(200).json(groups);
    } catch (err) {
        next(err);
    }
});

// POST /api/chat/groups -> Create a new chat group and notify connected clients
router.post("/groups", async (req, res, next) => {
    try {
        const name = String(req.body.name || "").trim();
        const description = String(req.body.description || "").trim();

        if (!name || name.length < 2) {
            return res.status(400).json({ message: "Group name must be at least 2 characters" });
        }

        const existing = await ChatGroup.findOne({
            name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") }
        });

        if (existing) {
            return res.status(400).json({ message: "A group with this name already exists" });
        }

        const group = await ChatGroup.create({
            name,
            description,
            createdBy: req.user.id
        });

        const io = req.app.get("io");
        if (io) {
            io.emit("chat:group_created", group);
        }

        res.status(201).json(group);
    } catch (err) {
        next(err);
    }
});

// GET /api/chat/messages?groupId=... -> Load recent messages (scoped by groupId if provided)
router.get("/messages", async (req, res, next) => {
    try {
        const { groupId } = req.query;
        const filter = {};

        if (groupId) {
            if (!mongoose.Types.ObjectId.isValid(groupId)) {
                return res.status(400).json({ message: "Invalid group ID" });
            }

            const targetGroup = await ChatGroup.findById(groupId);
            if (!targetGroup) {
                return res.status(404).json({ message: "Group not found" });
            }

            // Include legacy messages without group in the General group
            if (targetGroup.name === "General") {
                filter.$or = [{ group: targetGroup._id }, { group: null }];
            } else {
                filter.group = targetGroup._id;
            }
        }

        const recent = await Message.find(filter)
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json(recent.reverse());
    } catch (err) {
        next(err);
    }
});

// POST /api/chat/messages -> REST endpoint that persists and broadcasts to the group room
router.post("/messages", async (req, res, next) => {
    try {
        const username = String(req.body.username || "").trim();
        const text = String(req.body.text || "").trim();
        const groupId = req.body.groupId ? String(req.body.groupId) : null;

        if (!username || username.length < 2) {
            return res.status(400).json({ message: "Username must be at least 2 characters" });
        }
        if (!text) {
            return res.status(400).json({ message: "Message text is required" });
        }

        if (groupId && !mongoose.Types.ObjectId.isValid(groupId)) {
            return res.status(400).json({ message: "Invalid group ID" });
        }

        const saved = await Message.create({
            user: req.user.id,
            group: groupId,
            username,
            text
        });

        const io = req.app.get("io");
        if (io) {
            if (groupId) {
                io.to(groupId).emit("chat:message", saved);
            } else {
                io.emit("chat:message", saved);
            }
        }

        res.status(201).json(saved);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
