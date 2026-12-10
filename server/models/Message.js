const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        group: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ChatGroup",
            default: null
        },
        username: {
            type: String,
            required: [true, "Username is required"],
            trim: true,
            minlength: [2, "Username must be at least 2 characters"],
            maxlength: [40, "Username cannot exceed 40 characters"]
        },
        text: {
            type: String,
            required: [true, "Message text is required"],
            trim: true,
            maxlength: [1000, "Message cannot exceed 1000 characters"]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);
