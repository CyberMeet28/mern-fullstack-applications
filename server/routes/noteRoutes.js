const express = require("express");
const mongoose = require("mongoose");
const Note = require("../models/Note");
const auth = require("../middleware/auth");

const router = express.Router();

// All note routes require an authenticated user
router.use(auth);

// GET /api/notes?search=... -> Fetch user's notes with pinned notes first
router.get("/", async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const filter = { user: req.user.id };

        if (search) {
            const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.title = { $regex: safeSearch, $options: "i" };
        }

        const notes = await Note.find(filter).sort({ pinned: -1, updatedAt: -1 });
        res.status(200).json(notes);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/notes -> Create a new note
router.post("/", async (req, res) => {
    try {
        const title = String(req.body.title || "").trim();
        const content = String(req.body.content || "").trim();
        const pinned = Boolean(req.body.pinned);

        if (!title) {
            return res.status(400).json({ message: "Note title is required" });
        }
        if (!content) {
            return res.status(400).json({ message: "Note content is required" });
        }

        const note = await Note.create({
            user: req.user.id,
            title,
            content,
            pinned
        });

        res.status(201).json(note);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// PUT /api/notes/:id -> Update own note (title, content, pinned)
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid note ID" });
        }

        const note = await Note.findById(req.params.id);
        if (!note) {
            return res.status(404).json({ message: "Note not found" });
        }

        if (note.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this note" });
        }

        if (req.body.title !== undefined) {
            const title = String(req.body.title).trim();
            if (!title) {
                return res.status(400).json({ message: "Note title cannot be empty" });
            }
            note.title = title;
        }

        if (req.body.content !== undefined) {
            const content = String(req.body.content).trim();
            if (!content) {
                return res.status(400).json({ message: "Note content cannot be empty" });
            }
            note.content = content;
        }

        if (req.body.pinned !== undefined) {
            note.pinned = Boolean(req.body.pinned);
        }

        await note.save();
        res.status(200).json(note);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// PATCH /api/notes/:id/pin -> Toggle pin status of own note
router.patch("/:id/pin", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid note ID" });
        }

        const note = await Note.findById(req.params.id);
        if (!note) {
            return res.status(404).json({ message: "Note not found" });
        }

        if (note.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to modify this note" });
        }

        note.pinned = req.body.pinned !== undefined ? Boolean(req.body.pinned) : !note.pinned;
        await note.save();

        res.status(200).json(note);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// DELETE /api/notes/:id -> Delete own note
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid note ID" });
        }

        const note = await Note.findById(req.params.id);
        if (!note) {
            return res.status(404).json({ message: "Note not found" });
        }

        if (note.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this note" });
        }

        await note.deleteOne();
        res.status(200).json({ message: "Note deleted successfully" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
