const express = require("express");
const Post = require("../models/Post");
const auth = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();


router.post("/", auth, upload.single("image"), async (req, res) => {
    try {
        const { title, content } = req.body;

        const post = await Post.create({
            title,
            content,
            image: req.file
                ? `/uploads/${req.file.filename}`
                : "",
            author: req.user.id
        });

        res.status(201).json(post);

    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});




router.get("/", async (req, res) => {
    try {
        const search = String(req.query.search || "");

        const page = Math.max(
            1, parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            50, Math.max(1, parseInt(req.query.limit, 10) || 5)
        );

        const safeSearch = search.replace(
            /[.*+?^${}()|[\]\\]/g, "\\$&"
        );

        const filter = {
            title: {
                $regex: safeSearch,
                $options: "i"
            }
        };

        const posts = await Post.find(filter)
            .populate("author", "name")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Post.countDocuments(filter);

        res.json({
            posts,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        });

    } catch (err) {
        res.status(500).json({
            message: err.message
        });
    }
});




router.get("/:id", async (req, res) => {
    try {
        const post = await Post.findById(req.params.id)
            .populate("author", "name");

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        res.json(post);

    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});




const checkOwner = async (req, res, next) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        if (post.author.toString() !== req.user.id) {
            return res.status(403).json({
                message: "Not allowed"
            });
        }

        req.post = post;
        next();

    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
};



router.put("/:id", auth, checkOwner, upload.single("image"), async (req, res) => {
    try {
        const post = req.post;

        if (req.body.title !== undefined) {
            post.title = req.body.title;
        }

        if (req.body.content !== undefined) {
            post.content = req.body.content;
        }

        if (req.file) {
            post.image = `/uploads/${req.file.filename}`;
        }

        await post.save();

        res.json(post);

    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});



router.delete("/:id", auth, checkOwner, async (req, res) => {
    try {
        await req.post.deleteOne();

        res.json({
            message: "Post deleted successfully"
        });

    } catch (err) {
        res.status(500).json({
            message: err.message
        });
    }
});

module.exports = router;