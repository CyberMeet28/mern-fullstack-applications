const mongoose = require("mongoose");

const borrowRecordSchema = new mongoose.Schema(
    {
        book: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Book",
            required: [true, "Book reference is required"]
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: [true, "Student reference is required"]
        },
        issuedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        status: {
            type: String,
            enum: ["issued", "returned"],
            default: "issued"
        },
        issuedAt: {
            type: Date,
            default: Date.now
        },
        returnedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("BorrowRecord", borrowRecordSchema);
