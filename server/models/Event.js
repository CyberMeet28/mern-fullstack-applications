const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Event title is required"],
            trim: true,
            minlength: [3, "Event title must be at least 3 characters"]
        },
        description: {
            type: String,
            required: [true, "Event description is required"],
            trim: true
        },
        date: {
            type: Date,
            required: [true, "Event date is required"]
        },
        location: {
            type: String,
            required: [true, "Event location is required"],
            trim: true
        },
        totalSeats: {
            type: Number,
            required: [true, "Total seats is required"],
            min: [1, "Total seats must be at least 1"]
        },
        availableSeats: {
            type: Number,
            required: [true, "Available seats is required"],
            min: [0, "Available seats cannot be negative"]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
