const express = require("express");
const mongoose = require("mongoose");
const Board = require("../models/Board");
const BoardList = require("../models/BoardList");
const BoardCard = require("../models/BoardCard");
const Activity = require("../models/Activity");
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();

const isBoardMember = (board, userId) => {
    if (!board) return false;
    if (board.ownerId.toString() === userId) return true;
    return (board.members || []).some(m => (m.userId?._id || m.userId).toString() === userId);
};

const emitBoardUpdate = (req, boardId, event = "board:updated") => {
    const io = req.app.get("io");
    if (io) {
        io.to(`board:${boardId}`).emit(event, { boardId: String(boardId) });
    }
};

router.use(auth);

// GET /api/boards -> Boards accessible to the authenticated user
router.get("/boards", async (req, res, next) => {
    try {
        const boards = await Board.find({
            $or: [{ ownerId: req.user.id }, { "members.userId": req.user.id }]
        })
            .populate("ownerId", "name email")
            .populate("members.userId", "name email")
            .sort({ updatedAt: -1 });

        res.status(200).json(boards);
    } catch (err) {
        next(err);
    }
});

// POST /api/boards -> Create a board
router.post("/boards", async (req, res, next) => {
    try {
        const title = String(req.body.title || "").trim();
        if (!title || title.length < 2) {
            return res.status(400).json({ message: "Board title must be at least 2 characters" });
        }

        const board = await Board.create({
            ownerId: req.user.id,
            title,
            members: [{ userId: req.user.id, role: "owner" }]
        });

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Created board "${board.title}"`
        });

        const populated = await Board.findById(board._id)
            .populate("ownerId", "name email")
            .populate("members.userId", "name email");

        res.status(201).json(populated);
    } catch (err) {
        next(err);
    }
});

// GET /api/boards/:id -> Get board with lists, cards, and activity log (member only)
router.get("/boards/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid board ID" });
        }

        const board = await Board.findById(req.params.id)
            .populate("ownerId", "name email")
            .populate("members.userId", "name email");

        if (!board) return res.status(404).json({ message: "Board not found" });
        if (!isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        const [lists, cards, activities] = await Promise.all([
            BoardList.find({ boardId: board._id }).sort({ position: 1 }),
            BoardCard.find({ boardId: board._id })
                .populate("assignee", "name email")
                .sort({ position: 1 }),
            Activity.find({ boardId: board._id })
                .populate("userId", "name")
                .sort({ time: -1 })
                .limit(30)
        ]);

        res.status(200).json({ board, lists, cards, activities });
    } catch (err) {
        next(err);
    }
});

// POST /api/boards/:id/invite -> Invite existing user by email
router.post("/boards/:id/invite", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid board ID" });
        }

        const board = await Board.findById(req.params.id);
        if (!board) return res.status(404).json({ message: "Board not found" });
        if (!isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not allowed to invite to this board" });
        }

        const email = String(req.body.email || "").trim().toLowerCase();
        if (!email) return res.status(400).json({ message: "User email is required" });

        const targetUser = await User.findOne({ email }).select("_id name email");
        if (!targetUser) return res.status(404).json({ message: "No user found with this email" });

        if (isBoardMember(board, targetUser._id.toString())) {
            return res.status(409).json({ message: "User is already a member of this board" });
        }

        board.members.push({ userId: targetUser._id, role: "member" });
        await board.save();

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Invited ${targetUser.name} to the board`
        });

        emitBoardUpdate(req, board._id);

        const updated = await Board.findById(board._id)
            .populate("ownerId", "name email")
            .populate("members.userId", "name email");

        res.status(200).json(updated);
    } catch (err) {
        next(err);
    }
});

// POST /api/boards/:id/lists -> Add list to board
router.post("/boards/:id/lists", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid board ID" });
        }

        const board = await Board.findById(req.params.id);
        if (!board) return res.status(404).json({ message: "Board not found" });
        if (!isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        const title = String(req.body.title || "").trim();
        if (!title) return res.status(400).json({ message: "List title is required" });

        const lastList = await BoardList.findOne({ boardId: board._id }).sort({ position: -1 });
        const position = lastList ? lastList.position + 1000 : 1000;

        const list = await BoardList.create({
            boardId: board._id,
            title,
            position
        });

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Added list "${list.title}"`
        });

        emitBoardUpdate(req, board._id);
        res.status(201).json(list);
    } catch (err) {
        next(err);
    }
});

// POST /api/cards -> Create card inside a list
router.post("/cards", async (req, res, next) => {
    try {
        const { boardId, listId, title, description, assignee, dueDate } = req.body;

        if (!mongoose.Types.ObjectId.isValid(boardId) || !mongoose.Types.ObjectId.isValid(listId)) {
            return res.status(400).json({ message: "Valid boardId and listId are required" });
        }

        const board = await Board.findById(boardId);
        if (!board) return res.status(404).json({ message: "Board not found" });
        if (!isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        const list = await BoardList.findOne({ _id: listId, boardId: board._id });
        if (!list) return res.status(404).json({ message: "List not found in this board" });

        const cleanTitle = String(title || "").trim();
        if (!cleanTitle) return res.status(400).json({ message: "Card title is required" });

        const lastCard = await BoardCard.findOne({ listId: list._id }).sort({ position: -1 });
        const position = lastCard ? lastCard.position + 1000 : 1000;

        const card = await BoardCard.create({
            boardId: board._id,
            listId: list._id,
            title: cleanTitle,
            description: String(description || "").trim(),
            assignee: assignee && mongoose.Types.ObjectId.isValid(assignee) ? assignee : null,
            dueDate: dueDate ? new Date(dueDate) : null,
            position
        });

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Created card "${card.title}" in "${list.title}"`
        });

        emitBoardUpdate(req, board._id);

        const populated = await BoardCard.findById(card._id).populate("assignee", "name email");
        res.status(201).json(populated);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/cards/:id/move -> Move or reorder card (supports gaps/decimals)
router.patch("/cards/:id/move", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid card ID" });
        }

        const card = await BoardCard.findById(req.params.id);
        if (!card) return res.status(404).json({ message: "Card not found" });

        const board = await Board.findById(card.boardId);
        if (!board || !isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        const { listId, position } = req.body;
        if (!listId || !mongoose.Types.ObjectId.isValid(listId)) {
            return res.status(400).json({ message: "Valid target listId is required" });
        }

        const targetList = await BoardList.findOne({ _id: listId, boardId: board._id });
        if (!targetList) return res.status(404).json({ message: "Target list not found" });

        const parsedPos = Number(position);
        if (Number.isNaN(parsedPos)) {
            return res.status(400).json({ message: "Valid numeric position is required" });
        }

        const prevListId = card.listId.toString();
        card.listId = targetList._id;
        card.position = parsedPos;
        await card.save();

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: prevListId === targetList._id.toString()
                ? `Reordered card "${card.title}"`
                : `Moved card "${card.title}" to "${targetList.title}"`
        });

        emitBoardUpdate(req, board._id);

        const populated = await BoardCard.findById(card._id).populate("assignee", "name email");
        res.status(200).json(populated);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/cards/:id -> Update card details (assignee, dueDate, title, description)
router.patch("/cards/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid card ID" });
        }

        const card = await BoardCard.findById(req.params.id);
        if (!card) return res.status(404).json({ message: "Card not found" });

        const board = await Board.findById(card.boardId);
        if (!board || !isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        if (req.body.title !== undefined) card.title = String(req.body.title).trim() || card.title;
        if (req.body.description !== undefined) card.description = String(req.body.description).trim();
        if (req.body.assignee !== undefined) {
            card.assignee = req.body.assignee && mongoose.Types.ObjectId.isValid(req.body.assignee)
                ? req.body.assignee
                : null;
        }
        if (req.body.dueDate !== undefined) {
            card.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
        }

        await card.save();

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Updated card "${card.title}"`
        });

        emitBoardUpdate(req, board._id);

        const populated = await BoardCard.findById(card._id).populate("assignee", "name email");
        res.status(200).json(populated);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/cards/:id -> Delete card
router.delete("/cards/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid card ID" });
        }

        const card = await BoardCard.findById(req.params.id);
        if (!card) return res.status(404).json({ message: "Card not found" });

        const board = await Board.findById(card.boardId);
        if (!board || !isBoardMember(board, req.user.id)) {
            return res.status(403).json({ message: "Not a member of this board" });
        }

        const title = card.title;
        await card.deleteOne();

        await Activity.create({
            boardId: board._id,
            userId: req.user.id,
            action: `Deleted card "${title}"`
        });

        emitBoardUpdate(req, board._id);
        res.status(200).json({ message: "Card deleted" });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
