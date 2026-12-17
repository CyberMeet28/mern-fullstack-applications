const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Recipe = require("../models/Recipe");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth);

// GET /api/users/favourites -> Return current user's saved favourite recipes
router.get("/favourites", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id)
            .select("favourites")
            .populate({
                path: "favourites",
                populate: { path: "authorId", select: "name email" }
            });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const favourites = (user.favourites || []).filter(Boolean);
        res.status(200).json(favourites);
    } catch (err) {
        next(err);
    }
});

// POST /api/users/favourites/:recipeId -> Save recipe to favourites without duplicates
router.post("/favourites/:recipeId", async (req, res, next) => {
    try {
        const { recipeId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(recipeId)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const recipe = await Recipe.findById(recipeId);
        if (!recipe) {
            return res.status(404).json({ message: "Recipe not found" });
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $addToSet: { favourites: recipe._id } },
            { new: true }
        ).select("favourites");

        res.status(200).json({
            message: "Added to favourites",
            favourites: user.favourites
        });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/users/favourites/:recipeId -> Remove recipe from favourites
router.delete("/favourites/:recipeId", async (req, res, next) => {
    try {
        const { recipeId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(recipeId)) {
            return res.status(400).json({ message: "Invalid recipe ID" });
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $pull: { favourites: recipeId } },
            { new: true }
        ).select("favourites");

        res.status(200).json({
            message: "Removed from favourites",
            favourites: user.favourites
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
