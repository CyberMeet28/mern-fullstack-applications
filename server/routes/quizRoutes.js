const express = require("express");
const QuizQuestion = require("../models/QuizQuestion");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth);

// GET /api/quiz/questions -> Return questions and options ONLY (never expose correct answers)
router.get("/questions", async (req, res, next) => {
    try {
        const questions = await QuizQuestion.find()
            .select("_id question options topic")
            .sort({ createdAt: 1 })
            .lean();

        // Explicit projection guarantees correctIndex is never sent before submission
        const safeQuestions = questions.map(q => ({
            _id: q._id,
            question: q.question,
            options: q.options,
            topic: q.topic
        }));

        res.status(200).json(safeQuestions);
    } catch (err) {
        next(err);
    }
});

// POST /api/quiz/questions -> Create a new quiz question
router.post("/questions", async (req, res, next) => {
    try {
        const question = String(req.body.question || "").trim();
        const topic = String(req.body.topic || "MERN Stack").trim() || "MERN Stack";
        const rawOptions = Array.isArray(req.body.options) ? req.body.options : [];
        const options = rawOptions.map(opt => String(opt || "").trim()).filter(Boolean);
        const correctIndex = Number(req.body.correctIndex);

        if (!question) {
            return res.status(400).json({ message: "Question text is required" });
        }

        if (options.length < 2) {
            return res.status(400).json({ message: "At least 2 non-empty options are required" });
        }

        if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
            return res.status(400).json({ message: "Select a valid correct option" });
        }

        const created = await QuizQuestion.create({
            question,
            options,
            correctIndex,
            topic
        });

        res.status(201).json({
            _id: created._id,
            question: created.question,
            options: created.options,
            topic: created.topic
        });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/quiz/questions/:id -> Delete a quiz question
router.delete("/questions/:id", async (req, res, next) => {
    try {
        const deleted = await QuizQuestion.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: "Question not found" });
        }
        res.status(200).json({ message: "Question deleted" });
    } catch (err) {
        next(err);
    }
});

// POST /api/quiz/submit -> Score submitted answers strictly on the server
router.post("/submit", async (req, res, next) => {
    try {
        const { answers } = req.body;

        if (!Array.isArray(answers)) {
            return res.status(400).json({ message: "Answers must be provided as an array" });
        }

        const questions = await QuizQuestion.find()
            .select("+correctIndex")
            .sort({ createdAt: 1 });

        if (questions.length === 0) {
            return res.status(404).json({ message: "No quiz questions configured" });
        }

        const answerMap = new Map();
        for (const item of answers) {
            if (item && item.questionId !== undefined) {
                answerMap.set(String(item.questionId), item.selectedIndex);
            }
        }

        let score = 0;
        const breakdown = questions.map(q => {
            const rawChoice = answerMap.get(String(q._id));
            const selectedIndex =
                typeof rawChoice === "number" && Number.isInteger(rawChoice) ? rawChoice : null;
            const isCorrect = selectedIndex !== null && selectedIndex === q.correctIndex;

            if (isCorrect) {
                score += 1;
            }

            return {
                questionId: q._id,
                question: q.question,
                options: q.options,
                selectedIndex,
                correctIndex: q.correctIndex,
                isCorrect
            };
        });

        const totalQuestions = questions.length;
        const percentage = Math.round((score / totalQuestions) * 100);

        res.status(200).json({
            score,
            totalQuestions,
            percentage,
            breakdown
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
