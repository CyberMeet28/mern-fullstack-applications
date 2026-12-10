const express = require("express");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const auth = require("../middleware/auth");
const profileUpload = require("../middleware/profileUpload");

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role || "user",
    phone: user.phone || "",
    location: user.location || "",
    bio: user.bio || "",
    avatar: user.avatar || "",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
});

router.use(auth);

// GET /api/profile -> Get logged-in user's profile (without password)
router.get("/", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json(sanitizeUser(user));
    } catch (err) {
        next(err);
    }
});

// PUT /api/profile -> Update logged-in user's own profile details
router.put("/", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const { name, email, phone, location, bio } = req.body;

        if (name !== undefined) {
            const trimmedName = String(name).trim();
            if (trimmedName.length < 2) {
                return res.status(400).json({ message: "Name must be at least 2 characters" });
            }
            user.name = trimmedName;
        }

        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();
            if (!EMAIL_REGEX.test(normalizedEmail)) {
                return res.status(400).json({ message: "Please enter a valid email address" });
            }
            const existing = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: user._id }
            });
            if (existing) {
                return res.status(409).json({ message: "Email is already in use by another account" });
            }
            user.email = normalizedEmail;
        }

        if (phone !== undefined) {
            user.phone = String(phone).trim();
        }
        if (location !== undefined) {
            user.location = String(location).trim();
        }
        if (bio !== undefined) {
            const trimmedBio = String(bio).trim();
            if (trimmedBio.length > 400) {
                return res.status(400).json({ message: "Bio cannot exceed 400 characters" });
            }
            user.bio = trimmedBio;
        }

        await user.save();
        res.status(200).json(sanitizeUser(user));
    } catch (err) {
        next(err);
    }
});

// POST /api/profile/avatar -> Upload JPG/PNG profile photo up to 2 MB
router.post("/avatar", profileUpload.single("avatar"), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "Please select a JPG or PNG image file" });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const previousAvatar = user.avatar;
        user.avatar = `/uploads/${req.file.filename}`;
        await user.save();

        if (previousAvatar && previousAvatar.startsWith("/uploads/avatar-")) {
            const oldPath = path.join(__dirname, "..", previousAvatar);
            fs.unlink(oldPath, () => {});
        }

        res.status(200).json({
            message: "Profile photo updated",
            user: sanitizeUser(user)
        });
    } catch (err) {
        next(err);
    }
});

// PUT /api/profile/password -> Verify old password and update hashed password
router.put("/password", async (req, res, next) => {
    try {
        const { oldPassword, newPassword } = req.body;

        if (!oldPassword || !newPassword) {
            return res.status(400).json({
                message: "Current password and new password are required"
            });
        }

        if (String(newPassword).length < 6) {
            return res.status(400).json({
                message: "New password must be at least 6 characters"
            });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const matches = await bcrypt.compare(String(oldPassword), user.password);
        if (!matches) {
            return res.status(400).json({ message: "Current password is incorrect" });
        }

        const isSamePassword = await bcrypt.compare(String(newPassword), user.password);
        if (isSamePassword) {
            return res.status(400).json({
                message: "New password must be different from your current password"
            });
        }

        user.password = await bcrypt.hash(String(newPassword), 10);
        await user.save();

        res.status(200).json({ message: "Password changed successfully" });
    } catch (err) {
        next(err);
    }
});

// Explicitly block accessing or modifying another user's profile by ID
router.get("/:id", async (req, res, next) => {
    try {
        if (req.params.id !== req.user.id) {
            return res.status(403).json({ message: "Forbidden: cannot view another user's profile" });
        }
        const user = await User.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json(sanitizeUser(user));
    } catch (err) {
        next(err);
    }
});

router.put("/:id", async (req, res) => {
    return res.status(403).json({
        message: "Forbidden: cannot modify another user's profile"
    });
});

module.exports = router;
