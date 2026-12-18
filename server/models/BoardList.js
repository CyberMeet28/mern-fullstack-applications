const mongoose = require("mongoose");

const boardListSchema = new mongoose.Schema(
    {
        boardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Board",
            required: true,
            index: true
        },
        title: {
            type: String,
            required: [true, "List title is required"],
            trim: true
        },
        position: {
            type: Number,
            required: true,
            default: 1000
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("BoardList", boardListSchema);
