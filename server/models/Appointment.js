const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
    {
        providerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true
        },
        customerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        start: {
            type: Date,
            required: true
        },
        end: {
            type: Date,
            required: true
        },
        status: {
            type: String,
            enum: ["Booked", "Cancelled", "Completed"],
            default: "Booked"
        },
        notes: {
            type: String,
            default: "",
            trim: true,
            maxlength: [400, "Notes cannot exceed 400 characters"]
        },
        reminderSent: {
            type: Boolean,
            default: false
        },
        reminderClaimedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

// Prevent double booking for active ("Booked") appointments on the same provider & start time
appointmentSchema.index(
    { providerId: 1, start: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "Booked" }
    }
);

module.exports = mongoose.model("Appointment", appointmentSchema);
