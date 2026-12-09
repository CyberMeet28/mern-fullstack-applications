const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const contactSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        name: {
            type: String,
            required: [true, "Contact name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"],
            maxlength: [100, "Name cannot exceed 100 characters"]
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
        },
        phone: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true,
            validate: {
                validator: (val) => {
                    if (!/^[+\d\s()-]+$/.test(val)) return false;
                    const digits = val.replace(/\D/g, "");
                    return digits.length >= 10 && digits.length <= 15;
                },
                message: "Phone number must contain 10 to 15 digits"
            }
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Contact", contactSchema);
