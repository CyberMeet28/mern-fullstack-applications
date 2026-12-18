const mongoose = require("mongoose");

const contentReportSchema = new mongoose.Schema(
    {
        reporterId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        postId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SocialPost",
            required: true
        },
        reason: {
            type: String,
            required: [true, "Report reason is required"],
            trim: true,
            maxlength: 400
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ContentReport", contentReportSchema);
