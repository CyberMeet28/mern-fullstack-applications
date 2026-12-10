const mongoose = require("mongoose");

const quizQuestionSchema = new mongoose.Schema(
    {
        question: {
            type: String,
            required: [true, "Question text is required"],
            trim: true
        },
        options: {
            type: [String],
            required: true,
            validate: {
                validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.every(opt => Boolean(String(opt).trim())),
                message: "At least 2 non-empty options are required"
            }
        },
        correctIndex: {
            type: Number,
            required: true,
            min: 0,
            select: false
        },
        topic: {
            type: String,
            default: "MERN Stack",
            trim: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("QuizQuestion", quizQuestionSchema);
