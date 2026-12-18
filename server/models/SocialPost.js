const mongoose = require("mongoose");

const socialPostSchema = new mongoose.Schema(
    {
        authorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        media: {
            type: [String],
            default: []
        },
        caption: {
            type: String,
            default: "",
            trim: true,
            maxlength: 1500
        },
        likeCount: {
            type: Number,
            default: 0,
            min: 0
        },
        commentCount: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { timestamps: true }
);

socialPostSchema.index({ authorId: 1, createdAt: -1 });
socialPostSchema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model("SocialPost", socialPostSchema);
