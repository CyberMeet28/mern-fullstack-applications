const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        role: {
            type: String,
            enum: ["owner", "member"],
            default: "member"
        }
    },
    { _id: false }
);

const boardSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        title: {
            type: String,
            required: [true, "Board title is required"],
            trim: true
        },
        members: {
            type: [memberSchema],
            default: []
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Board", boardSchema);
