const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        rating: {
            type: Number,
            required: [true, "Rating is required"],
            min: [1, "Rating must be between 1 and 5"],
            max: [5, "Rating must be between 1 and 5"],
            validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number between 1 and 5"
            }
        },
        comment: {
            type: String,
            required: [true, "Feedback comment is required"],
            trim: true,
            minlength: [3, "Comment must be at least 3 characters"],
            maxlength: [1000, "Comment cannot exceed 1000 characters"]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
