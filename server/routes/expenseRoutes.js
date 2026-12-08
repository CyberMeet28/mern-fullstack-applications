const express = require("express");
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const auth = require("../middleware/auth");

const router = express.Router();

const MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

// Build common filter object from user ID and optional month, year, category query params
const buildExpenseFilter = (userId, query, includeCategory = true) => {
    const filter = {
        user: new mongoose.Types.ObjectId(userId)
    };

    const month = query.month ? parseInt(query.month, 10) : null;
    const year = query.year ? parseInt(query.year, 10) : null;

    if (year && month && month >= 1 && month <= 12) {
        filter.date = {
            $gte: new Date(Date.UTC(year, month - 1, 1)),
            $lt: new Date(Date.UTC(year, month, 1))
        };
    } else if (year) {
        filter.date = {
            $gte: new Date(Date.UTC(year, 0, 1)),
            $lt: new Date(Date.UTC(year + 1, 0, 1))
        };
    } else if (month && month >= 1 && month <= 12) {
        filter.$expr = { $eq: [{ $month: "$date" }, month] };
    }

    if (includeCategory && query.category && query.category !== "All") {
        filter.category = query.category;
    }

    return filter;
};

// Summary and chart routes MUST be declared before "/:id"

// GET /api/expenses/summary -> Total income, total expense and balance
router.get("/summary", auth, async (req, res) => {
    try {
        const matchStage = buildExpenseFilter(req.user.id, req.query, true);

        const stats = await Expense.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: "$type",
                    total: { $sum: "$amount" }
                }
            }
        ]);

        let totalIncome = 0;
        let totalExpense = 0;

        for (const item of stats) {
            if (item._id === "income") totalIncome = item.total;
            if (item._id === "expense") totalExpense = item.total;
        }

        res.json({
            totalIncome,
            totalExpense,
            balance: totalIncome - totalExpense
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/expenses/by-category -> Category-wise expense totals for pie chart
router.get("/by-category", auth, async (req, res) => {
    try {
        const matchStage = buildExpenseFilter(req.user.id, req.query, false);
        matchStage.type = "expense";

        const data = await Expense.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: "$category",
                    total: { $sum: "$amount" }
                }
            },
            { $sort: { total: -1 } }
        ]);

        const formatted = data.map(item => ({
            category: item._id,
            total: item.total
        }));

        res.json(formatted);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/expenses/monthly -> Monthly expense totals for bar chart
router.get("/monthly", auth, async (req, res) => {
    try {
        const queryWithoutMonth = {
            year: req.query.year,
            category: req.query.category
        };
        const matchStage = buildExpenseFilter(req.user.id, queryWithoutMonth, true);
        matchStage.type = "expense";

        const data = await Expense.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: {
                        year: { $year: "$date" },
                        month: { $month: "$date" }
                    },
                    total: { $sum: "$amount" }
                }
            },
            {
                $sort: {
                    "_id.year": 1,
                    "_id.month": 1
                }
            }
        ]);

        const formatted = data.map(item => ({
            month: `${MONTH_NAMES[item._id.month - 1]} ${item._id.year}`,
            total: item.total
        }));

        res.json(formatted);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/expenses -> Create new income or expense
router.post("/", auth, async (req, res) => {
    try {
        const { title, amount, type, category, date, note } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ message: "Title is required" });
        }

        if (!category || !category.trim()) {
            return res.status(400).json({ message: "Category is required" });
        }

        const parsedAmount = Number(amount);
        if (typeof amount === "boolean" || Number.isNaN(parsedAmount) || parsedAmount < 1) {
            return res.status(400).json({ message: "Amount must be at least 1" });
        }

        if (!["income", "expense"].includes(type)) {
            return res.status(400).json({ message: "Type must be income or expense" });
        }

        let parsedDate = new Date();
        if (date) {
            parsedDate = new Date(date);
            if (Number.isNaN(parsedDate.getTime())) {
                return res.status(400).json({ message: "Invalid date" });
            }
        }

        const expense = await Expense.create({
            user: req.user.id,
            title: title.trim(),
            amount: parsedAmount,
            type,
            category: category.trim(),
            date: parsedDate,
            note: note ? String(note).trim() : ""
        });

        res.status(201).json(expense);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// GET /api/expenses -> Get logged-in user's expenses (with optional month, year, category filters)
router.get("/", auth, async (req, res) => {
    try {
        const filter = buildExpenseFilter(req.user.id, req.query, true);

        const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });
        res.json(expenses);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PUT /api/expenses/:id -> Update own expense
router.put("/:id", auth, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid expense ID" });
        }

        const expense = await Expense.findById(req.params.id);

        if (!expense) {
            return res.status(404).json({ message: "Expense not found" });
        }

        if (expense.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed" });
        }

        const { title, amount, type, category, date, note } = req.body;

        if (title !== undefined) {
            if (!String(title).trim()) {
                return res.status(400).json({ message: "Title cannot be empty" });
            }
            expense.title = String(title).trim();
        }

        if (category !== undefined) {
            if (!String(category).trim()) {
                return res.status(400).json({ message: "Category cannot be empty" });
            }
            expense.category = String(category).trim();
        }

        if (amount !== undefined) {
            const parsedAmount = Number(amount);
            if (typeof amount === "boolean" || Number.isNaN(parsedAmount) || parsedAmount < 1) {
                return res.status(400).json({ message: "Amount must be at least 1" });
            }
            expense.amount = parsedAmount;
        }

        if (type !== undefined) {
            if (!["income", "expense"].includes(type)) {
                return res.status(400).json({ message: "Type must be income or expense" });
            }
            expense.type = type;
        }

        if (date !== undefined) {
            const parsedDate = new Date(date);
            if (Number.isNaN(parsedDate.getTime())) {
                return res.status(400).json({ message: "Invalid date" });
            }
            expense.date = parsedDate;
        }

        if (note !== undefined) {
            expense.note = String(note).trim();
        }

        await expense.save();
        res.json(expense);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// DELETE /api/expenses/:id -> Delete own expense
router.delete("/:id", auth, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid expense ID" });
        }

        const expense = await Expense.findById(req.params.id);

        if (!expense) {
            return res.status(404).json({ message: "Expense not found" });
        }

        if (expense.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed" });
        }

        await expense.deleteOne();
        res.json({ message: "Expense deleted successfully" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
