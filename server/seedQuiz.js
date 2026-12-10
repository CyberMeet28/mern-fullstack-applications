const mongoose = require("mongoose");
require("dotenv").config();

const QuizQuestion = require("./models/QuizQuestion");

const SAMPLE_QUESTIONS = [
    {
        topic: "Express & HTTP",
        question: "Which HTTP status code should an Express endpoint return when an authenticated non-admin user tries to access an admin-only route?",
        options: ["401 Unauthorized", "403 Forbidden", "404 Not Found", "409 Conflict"],
        correctIndex: 1
    },
    {
        topic: "MongoDB & Mongoose",
        question: "Which Mongoose method replaces a stored ObjectId reference with the related document's fields?",
        options: ["aggregate()", "populate()", "lean()", "skip()"],
        correctIndex: 1
    },
    {
        topic: "Security & Auth",
        question: "Why should passwords be hashed with bcryptjs before saving to MongoDB?",
        options: [
            "To compress database storage size",
            "So passwords can be decrypted back into plain text on login",
            "Because bcrypt is a one-way salted hash that protects credentials if the DB leaks",
            "To automatically generate a JWT token"
        ],
        correctIndex: 2
    },
    {
        topic: "React Hooks",
        question: "Why should a Socket.IO component return a cleanup function from useEffect?",
        options: [
            "To remove event listeners and close the socket so duplicate handlers do not accumulate",
            "To automatically restart the Express server",
            "To bypass CORS restrictions in production",
            "To convert WebSockets into REST polling"
        ],
        correctIndex: 0
    },
    {
        topic: "MongoDB Aggregation",
        question: "In a MongoDB aggregation pipeline, which stage groups documents by a key and calculates sums or averages?",
        options: ["$sort", "$match", "$group", "$limit"],
        correctIndex: 2
    },
    {
        topic: "Concurrency",
        question: "How can an Express route safely prevent negative stock counts when two requests arrive simultaneously?",
        options: [
            "Disable the button only in React",
            "Read stock into a JavaScript variable and wait 100ms",
            "Use an atomic findOneAndUpdate query checking available count > 0 with $inc",
            "Store stock totals only in localStorage"
        ],
        correctIndex: 2
    }
];

const seedQuiz = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        let inserted = 0;
        for (const q of SAMPLE_QUESTIONS) {
            const exists = await QuizQuestion.findOne({ question: q.question });
            if (!exists) {
                await QuizQuestion.create(q);
                inserted += 1;
            }
        }

        console.log(`Quiz seed complete. Inserted ${inserted} new question(s).`);
    } catch (err) {
        console.error("Failed to seed quiz:", err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedQuiz();
