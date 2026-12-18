const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Follow = require("../models/Follow");
const SocialPost = require("../models/SocialPost");
const SocialLike = require("../models/SocialLike");
const SocialComment = require("../models/SocialComment");
const Notification = require("../models/Notification");
const UserBlock = require("../models/UserBlock");
const ContentReport = require("../models/ContentReport");
const auth = require("../middleware/auth");
const upload = require("../middleware/upload");
const {
    getCachedJson,
    setCachedJson,
    invalidateUserFeedCache
} = require("../config/redis");

const router = express.Router();

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getBlockedUserIds = async (userId) => {
    const blocks = await UserBlock.find({
        $or: [{ blockerId: userId }, { blockedId: userId }]
    }).lean();

    const set = new Set();
    for (const b of blocks) {
        if (b.blockerId.toString() !== userId) set.add(b.blockerId.toString());
        if (b.blockedId.toString() !== userId) set.add(b.blockedId.toString());
    }
    return Array.from(set);
};

const isBlockedBetween = async (userA, userB) => {
    const block = await UserBlock.findOne({
        $or: [
            { blockerId: userA, blockedId: userB },
            { blockerId: userB, blockedId: userA }
        ]
    });
    return Boolean(block);
};

const createAndEmitNotification = async (req, { userId, actorId, type, postId = null }) => {
    if (String(userId) === String(actorId)) return;
    const notif = await Notification.create({ userId, actorId, type, postId });
    const populated = await Notification.findById(notif._id).populate("actorId", "name avatar");
    const io = req.app.get("io");
    if (io) {
        io.to(`user:${userId}`).emit("social:notification", populated);
    }
};

router.use(auth);

// GET /api/social/users?search= -> Search users (excluding blocked relationships)
router.get("/users", async (req, res, next) => {
    try {
        const search = String(req.query.search || "").trim();
        const blockedIds = await getBlockedUserIds(req.user.id);

        const filter = {
            _id: { $nin: [req.user.id, ...blockedIds] }
        };
        if (search) {
            filter.name = { $regex: escapeRegex(search), $options: "i" };
        }

        const [users, myFollows] = await Promise.all([
            User.find(filter).select("name email avatar bio").limit(25).lean(),
            Follow.find({ followerId: req.user.id }).select("followingId").lean()
        ]);

        const followingSet = new Set(myFollows.map(f => f.followingId.toString()));

        res.status(200).json(
            users.map(u => ({
                ...u,
                isFollowing: followingSet.has(u._id.toString())
            }))
        );
    } catch (err) {
        next(err);
    }
});

// GET /api/social/users/:id/profile -> View user profile, counts, follow/block status
router.get("/users/:id/profile", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }

        const targetId = req.params.id;
        if (await isBlockedBetween(req.user.id, targetId)) {
            return res.status(403).json({ message: "Profile unavailable due to block settings" });
        }

        const [user, followersCount, followingCount, followDoc, posts] = await Promise.all([
            User.findById(targetId).select("name email avatar bio").lean(),
            Follow.countDocuments({ followingId: targetId }),
            Follow.countDocuments({ followerId: targetId }),
            Follow.findOne({ followerId: req.user.id, followingId: targetId }),
            SocialPost.find({ authorId: targetId })
                .populate("authorId", "name avatar")
                .sort({ createdAt: -1 })
                .limit(20)
                .lean()
        ]);

        if (!user) return res.status(404).json({ message: "User not found" });

        res.status(200).json({
            user,
            followersCount,
            followingCount,
            isFollowing: Boolean(followDoc),
            posts
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/social/users/:id/follow
router.post("/users/:id/follow", async (req, res, next) => {
    try {
        const targetId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }
        if (targetId === req.user.id) {
            return res.status(400).json({ message: "You cannot follow yourself" });
        }
        if (await isBlockedBetween(req.user.id, targetId)) {
            return res.status(403).json({ message: "Cannot follow this user due to block settings" });
        }

        const targetUser = await User.findById(targetId).select("_id");
        if (!targetUser) return res.status(404).json({ message: "User not found" });

        await Follow.create({ followerId: req.user.id, followingId: targetId });
        await invalidateUserFeedCache(req.user.id);
        await createAndEmitNotification(req, {
            userId: targetId,
            actorId: req.user.id,
            type: "follow"
        });

        res.status(201).json({ message: "Followed user" });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "Already following this user" });
        }
        next(err);
    }
});

// DELETE /api/social/users/:id/follow
router.delete("/users/:id/follow", async (req, res, next) => {
    try {
        const targetId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }

        await Follow.deleteOne({ followerId: req.user.id, followingId: targetId });
        await invalidateUserFeedCache(req.user.id);
        res.status(200).json({ message: "Unfollowed user" });
    } catch (err) {
        next(err);
    }
});

// POST /api/social/users/:id/block -> Block user and remove follow links
router.post("/users/:id/block", async (req, res, next) => {
    try {
        const targetId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }
        if (targetId === req.user.id) {
            return res.status(400).json({ message: "You cannot block yourself" });
        }

        await UserBlock.findOneAndUpdate(
            { blockerId: req.user.id, blockedId: targetId },
            { blockerId: req.user.id, blockedId: targetId },
            { upsert: true }
        );

        await Follow.deleteMany({
            $or: [
                { followerId: req.user.id, followingId: targetId },
                { followerId: targetId, followingId: req.user.id }
            ]
        });

        await Promise.all([
            invalidateUserFeedCache(req.user.id),
            invalidateUserFeedCache(targetId)
        ]);

        res.status(200).json({ message: "User blocked" });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/social/users/:id/block
router.delete("/users/:id/block", async (req, res, next) => {
    try {
        const targetId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }

        await UserBlock.deleteOne({ blockerId: req.user.id, blockedId: targetId });
        await invalidateUserFeedCache(req.user.id);
        res.status(200).json({ message: "User unblocked" });
    } catch (err) {
        next(err);
    }
});

// GET /api/social/feed?cursor=&limit= -> Cursor-based feed from followed users + self
router.get("/feed", async (req, res, next) => {
    try {
        const limit = Math.min(25, Math.max(1, parseInt(req.query.limit, 10) || 10));
        const cursor = req.query.cursor ? String(req.query.cursor) : "";

        const cacheKey = `feed:${req.user.id}:${cursor || "first"}:${limit}`;
        const cached = await getCachedJson(cacheKey);
        if (cached) {
            return res.status(200).json({ ...cached, redisCached: true });
        }

        const [follows, blockedIds] = await Promise.all([
            Follow.find({ followerId: req.user.id }).select("followingId").lean(),
            getBlockedUserIds(req.user.id)
        ]);

        const blockedSet = new Set(blockedIds);
        const authorIds = [
            req.user.id,
            ...follows.map(f => f.followingId.toString()).filter(id => !blockedSet.has(id))
        ];

        const query = { authorId: { $in: authorIds } };
        if (cursor) {
            const [cursorDateStr, cursorId] = cursor.split("_");
            const cursorDate = new Date(cursorDateStr);
            if (!Number.isNaN(cursorDate.getTime()) && mongoose.Types.ObjectId.isValid(cursorId)) {
                query.$or = [
                    { createdAt: { $lt: cursorDate } },
                    { createdAt: cursorDate, _id: { $lt: new mongoose.Types.ObjectId(cursorId) } }
                ];
            }
        }

        const rawPosts = await SocialPost.find(query)
            .populate("authorId", "name avatar")
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit + 1)
            .lean();

        const hasMore = rawPosts.length > limit;
        const pagePosts = hasMore ? rawPosts.slice(0, limit) : rawPosts;

        const postIds = pagePosts.map(p => p._id);
        const myLikes = await SocialLike.find({
            userId: req.user.id,
            postId: { $in: postIds }
        }).select("postId").lean();
        const likedSet = new Set(myLikes.map(l => l.postId.toString()));

        const posts = pagePosts.map(p => ({
            ...p,
            likedByMe: likedSet.has(p._id.toString())
        }));

        const last = pagePosts[pagePosts.length - 1];
        const nextCursor = hasMore && last
            ? `${new Date(last.createdAt).toISOString()}_${last._id}`
            : null;

        const payload = { posts, nextCursor, redisCached: false };
        await setCachedJson(cacheKey, payload, 45);

        res.status(200).json(payload);
    } catch (err) {
        next(err);
    }
});

// POST /api/social/posts -> Create social post with optional media upload
router.post("/posts", upload.array("media", 4), async (req, res, next) => {
    try {
        const caption = String(req.body.caption || "").trim();
        const media = (req.files || []).map(f => `/uploads/${f.filename}`);

        if (!caption && media.length === 0) {
            return res.status(400).json({ message: "Caption or media file is required" });
        }

        const post = await SocialPost.create({
            authorId: req.user.id,
            caption,
            media
        });

        // Invalidate cache for author and followers
        const followers = await Follow.find({ followingId: req.user.id }).select("followerId").lean();
        await Promise.all([
            invalidateUserFeedCache(req.user.id),
            ...followers.map(f => invalidateUserFeedCache(f.followerId.toString()))
        ]);

        const populated = await SocialPost.findById(post._id).populate("authorId", "name avatar").lean();
        res.status(201).json({ ...populated, likedByMe: false });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/social/posts/:id -> Author deletes own post
router.delete("/posts/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const post = await SocialPost.findById(req.params.id);
        if (!post) return res.status(404).json({ message: "Post not found" });
        if (post.authorId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this post" });
        }

        await Promise.all([
            SocialLike.deleteMany({ postId: post._id }),
            SocialComment.deleteMany({ postId: post._id }),
            post.deleteOne()
        ]);

        await invalidateUserFeedCache(req.user.id);
        res.status(200).json({ message: "Post deleted" });
    } catch (err) {
        next(err);
    }
});

// POST /api/social/posts/:id/like -> Like post (unique index prevents duplicates)
router.post("/posts/:id/like", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const post = await SocialPost.findById(req.params.id);
        if (!post) return res.status(404).json({ message: "Post not found" });

        if (await isBlockedBetween(req.user.id, post.authorId.toString())) {
            return res.status(403).json({ message: "Action blocked" });
        }

        await SocialLike.create({ postId: post._id, userId: req.user.id });
        const updated = await SocialPost.findByIdAndUpdate(
            post._id,
            { $inc: { likeCount: 1 } },
            { new: true }
        );

        await createAndEmitNotification(req, {
            userId: post.authorId,
            actorId: req.user.id,
            type: "like",
            postId: post._id
        });

        res.status(200).json({ likeCount: updated.likeCount, likedByMe: true });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "You already liked this post" });
        }
        next(err);
    }
});

// DELETE /api/social/posts/:id/like -> Unlike post
router.delete("/posts/:id/like", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const deleted = await SocialLike.findOneAndDelete({
            postId: req.params.id,
            userId: req.user.id
        });

        if (!deleted) {
            return res.status(404).json({ message: "Like not found" });
        }

        const updated = await SocialPost.findOneAndUpdate(
            { _id: req.params.id, likeCount: { $gt: 0 } },
            { $inc: { likeCount: -1 } },
            { new: true }
        );

        res.status(200).json({ likeCount: updated ? updated.likeCount : 0, likedByMe: false });
    } catch (err) {
        next(err);
    }
});

// GET /api/social/posts/:id/comments
router.get("/posts/:id/comments", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const blockedIds = await getBlockedUserIds(req.user.id);
        const comments = await SocialComment.find({
            postId: req.params.id,
            userId: { $nin: blockedIds }
        })
            .populate("userId", "name avatar")
            .sort({ createdAt: 1 });

        res.status(200).json(comments);
    } catch (err) {
        next(err);
    }
});

// POST /api/social/posts/:id/comments
router.post("/posts/:id/comments", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const text = String(req.body.text || "").trim();
        if (!text) return res.status(400).json({ message: "Comment text is required" });

        const post = await SocialPost.findById(req.params.id);
        if (!post) return res.status(404).json({ message: "Post not found" });

        if (await isBlockedBetween(req.user.id, post.authorId.toString())) {
            return res.status(403).json({ message: "Action blocked" });
        }

        const comment = await SocialComment.create({
            postId: post._id,
            userId: req.user.id,
            text
        });

        await SocialPost.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } });

        await createAndEmitNotification(req, {
            userId: post.authorId,
            actorId: req.user.id,
            type: "comment",
            postId: post._id
        });

        const populated = await SocialComment.findById(comment._id).populate("userId", "name avatar");
        res.status(201).json(populated);
    } catch (err) {
        next(err);
    }
});

// POST /api/social/posts/:id/report
router.post("/posts/:id/report", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid post ID" });
        }

        const reason = String(req.body.reason || "").trim();
        if (!reason) return res.status(400).json({ message: "Report reason is required" });

        const post = await SocialPost.findById(req.params.id);
        if (!post) return res.status(404).json({ message: "Post not found" });

        const report = await ContentReport.create({
            reporterId: req.user.id,
            postId: post._id,
            reason
        });

        res.status(201).json({ message: "Report submitted", report });
    } catch (err) {
        next(err);
    }
});

// GET /api/social/notifications
router.get("/notifications", async (req, res, next) => {
    try {
        const notifications = await Notification.find({ userId: req.user.id })
            .populate("actorId", "name avatar")
            .sort({ createdAt: -1 })
            .limit(40);

        res.status(200).json(notifications);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/social/notifications/read
router.patch("/notifications/read", async (req, res, next) => {
    try {
        await Notification.updateMany(
            { userId: req.user.id, read: false },
            { $set: { read: true } }
        );
        res.status(200).json({ message: "Notifications marked as read" });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
