const mongoose = require("mongoose");

const boardCardSchema = new mongoose.Schema(
    {
        boardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Board",
            required: true,
            index: true
        },
        listId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "BoardList",
            required: true,
            index: true
        },
        title: {
            type: String,
            required: [true, "Card title is required"],
            trim: true
        },
        description: {
            type: String,
            default: "",
            trim: true
        },
        assignee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        dueDate: {
            type: Date,
            default: null
        },
        position: {
            type: Number,
            required: true,
            default: 1000
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("BoardCard", boardCardSchema);
