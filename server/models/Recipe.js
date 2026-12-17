const mongoose = require("mongoose");

const recipeSchema = new mongoose.Schema(
    {
        authorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        title: {
            type: String,
            required: [true, "Recipe title is required"],
            trim: true,
            minlength: [2, "Title must be at least 2 characters"]
        },
        description: {
            type: String,
            default: "",
            trim: true
        },
        category: {
            type: String,
            default: "Main Course",
            trim: true
        },
        preparationTime: {
            type: Number,
            default: 15,
            min: [1, "Preparation time must be at least 1 minute"]
        },
        cookingTime: {
            type: Number,
            default: 20,
            min: [1, "Cooking time must be at least 1 minute"]
        },
        servings: {
            type: Number,
            default: 2,
            min: [1, "Servings must be at least 1"]
        },
        ingredients: {
            type: [String],
            required: true,
            validate: {
                validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.every(i => Boolean(String(i).trim())),
                message: "At least one non-empty ingredient is required"
            }
        },
        steps: {
            type: [String],
            required: true,
            validate: {
                validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.every(s => Boolean(String(s).trim())),
                message: "At least one non-empty cooking instruction is required"
            }
        },
        image: {
            type: String,
            default: ""
        },
        imagePublicId: {
            type: String,
            default: ""
        },
        avgRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },
        ratingCount: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Recipe", recipeSchema);
