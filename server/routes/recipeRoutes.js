const express = require("express");
const mongoose = require("mongoose");
const Recipe = require("../models/Recipe");
const RecipeRating = require("../models/RecipeRating");
const User = require("../models/User");
const auth = require("../middleware/auth");
const recipeUpload = require("../middleware/recipeUpload");
const { uploadBufferToCloudinary, deleteFromCloudinary } = require("../config/cloudinary");

const router = express.Router();

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseStringArray = (raw) => {
    if (Array.isArray(raw)) {
        return raw.map(item => String(item || "").trim()).filter(Boolean);
    }
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith("[")) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    return parsed.map(item => String(item || "").trim()).filter(Boolean);
                }
            } catch {
                // Fall back to newline-separated lines
            }
        }
        return trimmed.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    }
    return [];
};

const recalculateRecipeRating = async (recipeId) => {
    const objectId = new mongoose.Types.ObjectId(recipeId);
    const stats = await RecipeRating.aggregate([
        { $match: { recipeId: objectId } },
        {
            $group: {
                _id: "$recipeId",
                avgRating: { $avg: "$stars" },
                ratingCount: { $sum: 1 }
            }
        }
    ]);

    const avgRating = stats.length > 0 ? Math.round(stats[0].avgRating * 10) / 10 : 0;
    const ratingCount = stats.length > 0 ? stats[0].ratingCount : 0;

    return Recipe.findByIdAndUpdate(
        recipeId,
        { avgRating, ratingCount },
        { new: true }
    ).populate("authorId", "name email");
};

router.use(auth);

// GET /api/recipes/mine -> Static route before /:id
router.get("/mine", async (req, res, next) => {
    try {
        const recipes = await Recipe.find({ authorId: req.user.id })
            .populate("authorId", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json(recipes);
    } catch (err) {
        next(err);
    }
});

// GET /api/recipes?search=&ingredient=&category=&sort=&page=&limit=
router.get("/", async (req, res, next) => {
    try {
        const search = String(req.query.search || "").trim();
        const ingredient = String(req.query.ingredient || "").trim();
        const category = String(req.query.category || "").trim();
        const sortParam = String(req.query.sort || "latest");

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 9));

        const filter = {};
        if (search) {
            filter.title = { $regex: escapeRegex(search), $options: "i" };
        }
        if (ingredient) {
            filter.ingredients = { $regex: escapeRegex(ingredient), $options: "i" };
        }
        if (category && category !== "All") {
            filter.category = category;
        }

        let sortOption = { createdAt: -1 };
        if (sortParam === "highest_rated") {
            sortOption = { avgRating: -1, ratingCount: -1, createdAt: -1 };
        } else if (sortParam === "most_reviewed") {
            sortOption = { ratingCount: -1, avgRating: -1, createdAt: -1 };
        }

        const [recipes, total] = await Promise.all([
            Recipe.find(filter)
                .populate("authorId", "name email")
                .sort(sortOption)
                .skip((page - 1) * limit)
                .limit(limit),
            Recipe.countDocuments(filter)
        ]);

        res.status(200).json({
            recipes,
            total,
            page,
            totalPages: Math.ceil(total / limit) || 1
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/recipes/:id
router.get("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const recipe = await Recipe.findById(req.params.id).populate("authorId", "name email");
        if (!recipe) {
            return res.status(404).json({ message: "Recipe not found" });
        }

        res.status(200).json(recipe);
    } catch (err) {
        next(err);
    }
});

// POST /api/recipes -> Create recipe with optional Cloudinary image upload
router.post("/", recipeUpload.single("image"), async (req, res, next) => {
    let uploadedImage = null;

    try {
        const title = String(req.body.title || "").trim();
        const description = String(req.body.description || "").trim();
        const category = String(req.body.category || "Main Course").trim() || "Main Course";
        const preparationTime = Number(req.body.preparationTime || 15);
        const cookingTime = Number(req.body.cookingTime || 20);
        const servings = Number(req.body.servings || 2);
        const ingredients = parseStringArray(req.body.ingredients);
        const steps = parseStringArray(req.body.steps);

        if (!title || title.length < 2) {
            return res.status(400).json({ message: "Recipe title must be at least 2 characters" });
        }
        if (ingredients.length === 0) {
            return res.status(400).json({ message: "At least one ingredient is required" });
        }
        if (steps.length === 0) {
            return res.status(400).json({ message: "At least one cooking instruction is required" });
        }
        if (Number.isNaN(preparationTime) || preparationTime < 1) {
            return res.status(400).json({ message: "Preparation time must be at least 1 minute" });
        }
        if (Number.isNaN(cookingTime) || cookingTime < 1) {
            return res.status(400).json({ message: "Cooking time must be at least 1 minute" });
        }
        if (Number.isNaN(servings) || servings < 1) {
            return res.status(400).json({ message: "Servings must be at least 1" });
        }

        if (req.file) {
            uploadedImage = await uploadBufferToCloudinary(req.file.buffer, "mern-recipes");
        }

        const created = await Recipe.create({
            authorId: req.user.id,
            title,
            description,
            category,
            preparationTime,
            cookingTime,
            servings,
            ingredients,
            steps,
            image: uploadedImage ? uploadedImage.url : "",
            imagePublicId: uploadedImage ? uploadedImage.publicId : ""
        });

        const populated = await Recipe.findById(created._id).populate("authorId", "name email");
        res.status(201).json(populated);
    } catch (err) {
        if (uploadedImage?.publicId) {
            deleteFromCloudinary(uploadedImage.publicId).catch(() => {});
        }
        next(err);
    }
});

// PUT /api/recipes/:id -> Edit owned recipe with optional image replacement
router.put("/:id", recipeUpload.single("image"), async (req, res, next) => {
    let uploadedImage = null;

    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const recipe = await Recipe.findById(req.params.id);
        if (!recipe) {
            return res.status(404).json({ message: "Recipe not found" });
        }

        if (recipe.authorId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this recipe" });
        }

        const oldPublicId = recipe.imagePublicId;

        if (req.body.title !== undefined) {
            const title = String(req.body.title).trim();
            if (!title || title.length < 2) {
                return res.status(400).json({ message: "Recipe title must be at least 2 characters" });
            }
            recipe.title = title;
        }
        if (req.body.description !== undefined) {
            recipe.description = String(req.body.description).trim();
        }
        if (req.body.category !== undefined) {
            recipe.category = String(req.body.category).trim() || "Main Course";
        }
        if (req.body.preparationTime !== undefined) {
            const prep = Number(req.body.preparationTime);
            if (Number.isNaN(prep) || prep < 1) {
                return res.status(400).json({ message: "Preparation time must be at least 1 minute" });
            }
            recipe.preparationTime = prep;
        }
        if (req.body.cookingTime !== undefined) {
            const cook = Number(req.body.cookingTime);
            if (Number.isNaN(cook) || cook < 1) {
                return res.status(400).json({ message: "Cooking time must be at least 1 minute" });
            }
            recipe.cookingTime = cook;
        }
        if (req.body.servings !== undefined) {
            const serv = Number(req.body.servings);
            if (Number.isNaN(serv) || serv < 1) {
                return res.status(400).json({ message: "Servings must be at least 1" });
            }
            recipe.servings = serv;
        }
        if (req.body.ingredients !== undefined) {
            const ingredients = parseStringArray(req.body.ingredients);
            if (ingredients.length === 0) {
                return res.status(400).json({ message: "At least one ingredient is required" });
            }
            recipe.ingredients = ingredients;
        }
        if (req.body.steps !== undefined) {
            const steps = parseStringArray(req.body.steps);
            if (steps.length === 0) {
                return res.status(400).json({ message: "At least one cooking instruction is required" });
            }
            recipe.steps = steps;
        }

        if (req.file) {
            uploadedImage = await uploadBufferToCloudinary(req.file.buffer, "mern-recipes");
            recipe.image = uploadedImage.url;
            recipe.imagePublicId = uploadedImage.publicId;
        }

        await recipe.save();

        if (uploadedImage && oldPublicId && oldPublicId !== uploadedImage.publicId) {
            deleteFromCloudinary(oldPublicId).catch(() => {});
        }

        const populated = await Recipe.findById(recipe._id).populate("authorId", "name email");
        res.status(200).json(populated);
    } catch (err) {
        if (uploadedImage?.publicId) {
            deleteFromCloudinary(uploadedImage.publicId).catch(() => {});
        }
        next(err);
    }
});

// DELETE /api/recipes/:id -> Delete owned recipe and clean up ratings, favourites, and image
router.delete("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const recipe = await Recipe.findById(req.params.id);
        if (!recipe) {
            return res.status(404).json({ message: "Recipe not found" });
        }

        if (recipe.authorId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this recipe" });
        }

        const publicId = recipe.imagePublicId;

        await Promise.all([
            RecipeRating.deleteMany({ recipeId: recipe._id }),
            User.updateMany(
                { favourites: recipe._id },
                { $pull: { favourites: recipe._id } }
            ),
            recipe.deleteOne()
        ]);

        if (publicId) {
            deleteFromCloudinary(publicId).catch(() => {});
        }

        res.status(200).json({ message: "Recipe deleted successfully" });
    } catch (err) {
        next(err);
    }
});

// GET /api/recipes/:id/ratings -> List reviews for a recipe
router.get("/:id/ratings", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const ratings = await RecipeRating.find({ recipeId: req.params.id })
            .populate("userId", "name")
            .sort({ updatedAt: -1 });

        res.status(200).json(ratings);
    } catch (err) {
        next(err);
    }
});

// PUT /api/recipes/:id/rating -> Upsert rating (1-5) and recalculate recipe average
router.put("/:id/rating", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const recipe = await Recipe.findById(req.params.id);
        if (!recipe) {
            return res.status(404).json({ message: "Recipe not found" });
        }

        const stars = Number(req.body.stars);
        const review = String(req.body.review || "").trim();

        if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
            return res.status(400).json({ message: "Rating stars must be an integer between 1 and 5" });
        }

        const rating = await RecipeRating.findOneAndUpdate(
            { recipeId: recipe._id, userId: req.user.id },
            { stars, review },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        ).populate("userId", "name");

        const updatedRecipe = await recalculateRecipeRating(recipe._id);

        res.status(200).json({
            rating,
            avgRating: updatedRecipe.avgRating,
            ratingCount: updatedRecipe.ratingCount
        });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/recipes/:id/rating -> Remove current user's rating and recalculate average
router.delete("/:id/rating", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const deleted = await RecipeRating.findOneAndDelete({
            recipeId: req.params.id,
            userId: req.user.id
        });

        if (!deleted) {
            return res.status(404).json({ message: "Rating not found" });
        }

        const updatedRecipe = await recalculateRecipeRating(req.params.id);

        res.status(200).json({
            message: "Rating removed",
            avgRating: updatedRecipe ? updatedRecipe.avgRating : 0,
            ratingCount: updatedRecipe ? updatedRecipe.ratingCount : 0
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
