const mongoose = require("mongoose");

const chatGroupSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Group name is required"],
            unique: true,
            trim: true,
            minlength: [2, "Group name must be at least 2 characters"],
            maxlength: [40, "Group name cannot exceed 40 characters"]
        },
        description: {
            type: String,
            default: "",
            trim: true,
            maxlength: [140, "Description cannot exceed 140 characters"]
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ChatGroup", chatGroupSchema);
