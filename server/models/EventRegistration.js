const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const eventRegistrationSchema = new mongoose.Schema(
    {
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        name: {
            type: String,
            required: [true, "Registrant name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"]
        },
        email: {
            type: String,
            required: [true, "Email address is required"],
            trim: true,
            lowercase: true,
            validate: {
                validator: (val) => EMAIL_REGEX.test(val),
                message: "Please enter a valid email address"
            }
        }
    },
    { timestamps: true }
);

// Prevent duplicate email registrations for the same event at DB level
eventRegistrationSchema.index({ event: 1, email: 1 }, { unique: true });

module.exports = mongoose.model("EventRegistration", eventRegistrationSchema);
