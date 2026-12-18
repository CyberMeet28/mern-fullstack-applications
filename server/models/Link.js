const mongoose = require("mongoose");

const linkSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        code: {
            type: String,
            required: [true, "Short code is required"],
            unique: true,
            trim: true
        },
        originalUrl: {
            type: String,
            required: [true, "Original URL is required"],
            trim: true
        },
        expiresAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Link", linkSchema);
