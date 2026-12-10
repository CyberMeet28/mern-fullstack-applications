const express = require("express");
const Message = require("../models/Message");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth);

// GET /api/chat/messages -> Load previous chat messages in chronological order
router.get("/messages", async (req, res, next) => {
    try {
        const recent = await Message.find()
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json(recent.reverse());
    } catch (err) {
        next(err);
    }
});

// POST /api/chat/messages -> REST fallback / Postman-friendly endpoint that also broadcasts via Socket.IO
router.post("/messages", async (req, res, next) => {
    try {
        const username = String(req.body.username || "").trim();
        const text = String(req.body.text || "").trim();

        if (!username || username.length < 2) {
            return res.status(400).json({ message: "Username must be at least 2 characters" });
        }
        if (!text) {
            return res.status(400).json({ message: "Message text is required" });
        }

        const saved = await Message.create({
            user: req.user.id,
            username,
            text
        });

        const io = req.app.get("io");
        if (io) {
            io.emit("chat:message", saved);
        }

        res.status(201).json(saved);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
