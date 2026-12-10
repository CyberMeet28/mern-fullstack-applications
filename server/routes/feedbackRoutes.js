const express = require("express");
const Feedback = require("../models/Feedback");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth);

// Helper to compute overall average and per-star counts via MongoDB aggregation
const getFeedbackSummary = async () => {
    const [overallStats, distributionStats] = await Promise.all([
        Feedback.aggregate([
            {
                $group: {
                    _id: null,
                    averageRating: { $avg: "$rating" },
                    totalReviews: { $sum: 1 }
                }
            }
        ]),
        Feedback.aggregate([
            {
                $group: {
                    _id: "$rating",
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: -1 } }
        ])
    ]);

    const totalReviews = overallStats[0]?.totalReviews || 0;
    const rawAvg = overallStats[0]?.averageRating || 0;
    const averageRating = totalReviews > 0 ? Number(rawAvg.toFixed(2)) : 0;

    const countsByRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of distributionStats) {
        if (row._id >= 1 && row._id <= 5) {
            countsByRating[row._id] = row.count;
        }
    }

    return {
        averageRating,
        totalReviews,
        countsByRating
    };
};

// GET /api/feedback -> List feedback (optional ?rating=1..5) + MongoDB aggregated summary
router.get("/", async (req, res, next) => {
    try {
        const filter = {};
        if (req.query.rating !== undefined && req.query.rating !== "" && req.query.rating !== "All") {
            const parsedRating = Number(req.query.rating);
            if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
                return res.status(400).json({ message: "Rating filter must be between 1 and 5" });
            }
            filter.rating = parsedRating;
        }

        const [feedbacks, summary] = await Promise.all([
            Feedback.find(filter)
                .populate("user", "name")
                .sort({ createdAt: -1 }),
            getFeedbackSummary()
        ]);

        res.status(200).json({
            feedbacks,
            summary
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/feedback/summary -> Dedicated aggregation summary endpoint
router.get("/summary", async (req, res, next) => {
    try {
        const summary = await getFeedbackSummary();
        res.status(200).json(summary);
    } catch (err) {
        next(err);
    }
});

// POST /api/feedback -> Validate rating (1..5) and comment, store feedback, return updated summary
router.post("/", async (req, res, next) => {
    try {
        const rawRating = req.body.rating;
        const parsedRating = Number(rawRating);

        if (
            rawRating === undefined ||
            rawRating === null ||
            rawRating === "" ||
            typeof rawRating === "boolean" ||
            !Number.isInteger(parsedRating) ||
            parsedRating < 1 ||
            parsedRating > 5
        ) {
            return res.status(400).json({
                message: "Rating must be a whole number between 1 and 5"
            });
        }

        const comment = String(req.body.comment || "").trim();
        if (comment.length < 3) {
            return res.status(400).json({
                message: "Comment must be at least 3 characters"
            });
        }

        const created = await Feedback.create({
            user: req.user.id,
            rating: parsedRating,
            comment
        });

        const [populated, summary] = await Promise.all([
            Feedback.findById(created._id).populate("user", "name"),
            getFeedbackSummary()
        ]);

        res.status(201).json({
            feedback: populated,
            summary
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
