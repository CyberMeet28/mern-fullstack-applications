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
