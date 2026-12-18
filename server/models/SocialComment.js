const mongoose = require("mongoose");

const socialCommentSchema = new mongoose.Schema(
    {
        postId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SocialPost",
            required: true,
            index: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        text: {
            type: String,
            required: [true, "Comment text is required"],
            trim: true,
            maxlength: 600
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("SocialComment", socialCommentSchema);
