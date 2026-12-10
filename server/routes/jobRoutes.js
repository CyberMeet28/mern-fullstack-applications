const express = require("express");
const mongoose = require("mongoose");
const JobApplication = require("../models/JobApplication");
const auth = require("../middleware/auth");

const router = express.Router();

const ALLOWED_STATUSES = JobApplication.ALLOWED_STATUSES;

const getStatusCounts = async (userId) => {
    const grouped = await JobApplication.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(userId) } },
        {
            $group: {
                _id: "$status",
                count: { $sum: 1 }
            }
        }
    ]);

    const counts = {
        All: 0,
        Applied: 0,
        Interview: 0,
        Selected: 0,
        Rejected: 0
    };

    for (const row of grouped) {
        if (ALLOWED_STATUSES.includes(row._id)) {
            counts[row._id] = row.count;
            counts.All += row.count;
        }
    }

    return counts;
};

router.use(auth);

// GET /api/jobs?status=... -> List user's job applications and live status counts
router.get("/", async (req, res, next) => {
    try {
        const filter = { user: req.user.id };

        if (req.query.status && req.query.status !== "All") {
            const status = String(req.query.status);
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: "Status filter must be Applied, Interview, Selected, or Rejected"
                });
            }
            filter.status = status;
        }

        const [applications, counts] = await Promise.all([
            JobApplication.find(filter).sort({ date: -1, createdAt: -1 }),
            getStatusCounts(req.user.id)
        ]);

        res.status(200).json({ applications, counts });
    } catch (err) {
        next(err);
    }
});

// POST /api/jobs -> Create a job application (enforces Mongoose enum validation)
router.post("/", async (req, res, next) => {
    try {
        const { company, role, date, status } = req.body;

        const parsedDate = date ? new Date(date) : null;
        if (!date || !parsedDate || Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: "Valid application date is required" });
        }

        const application = await JobApplication.create({
            user: req.user.id,
            company,
            role,
            date: parsedDate,
            ...(status !== undefined ? { status } : {})
        });

        const counts = await getStatusCounts(req.user.id);
        res.status(201).json({ application, counts });
    } catch (err) {
        next(err);
    }
});

// PUT /api/jobs/:id -> Update own job application (including status change)
router.put("/:id", async (req, res, next) => {
    try {
        const application = await JobApplication.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: "Job application not found" });
        }

        if (application.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this application" });
        }

        const { company, role, date, status } = req.body;

        if (company !== undefined) application.company = company;
        if (role !== undefined) application.role = role;
        if (date !== undefined) {
            const parsedDate = new Date(date);
            if (Number.isNaN(parsedDate.getTime())) {
                return res.status(400).json({ message: "Valid application date is required" });
            }
            application.date = parsedDate;
        }
        if (status !== undefined) application.status = status;

        await application.save();
        const counts = await getStatusCounts(req.user.id);

        res.status(200).json({ application, counts });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/jobs/:id -> Delete own job application
router.delete("/:id", async (req, res, next) => {
    try {
        const application = await JobApplication.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: "Job application not found" });
        }

        if (application.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this application" });
        }

        await application.deleteOne();
        const counts = await getStatusCounts(req.user.id);

        res.status(200).json({
            message: "Application deleted successfully",
            counts
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
