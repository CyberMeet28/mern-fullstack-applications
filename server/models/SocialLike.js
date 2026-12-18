const mongoose = require("mongoose");

const socialLikeSchema = new mongoose.Schema(
    {
        postId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SocialPost",
            required: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

socialLikeSchema.index({ postId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("SocialLike", socialLikeSchema);
