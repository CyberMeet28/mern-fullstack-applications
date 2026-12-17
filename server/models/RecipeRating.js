const mongoose = require("mongoose");

const recipeRatingSchema = new mongoose.Schema(
    {
        recipeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Recipe",
            required: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        stars: {
            type: Number,
            required: [true, "Rating stars are required"],
            min: [1, "Rating must be between 1 and 5"],
            max: [5, "Rating must be between 1 and 5"],
            validate: {
                validator: Number.isInteger,
                message: "Rating stars must be a whole number"
            }
        },
        review: {
            type: String,
            default: "",
            trim: true,
            maxlength: [800, "Review cannot exceed 800 characters"]
        }
    },
    { timestamps: true }
);

// Prevent a user from submitting multiple separate ratings for the same recipe
recipeRatingSchema.index({ recipeId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("RecipeRating", recipeRatingSchema);
