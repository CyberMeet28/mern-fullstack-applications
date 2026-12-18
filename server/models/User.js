const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user"
    },
    phone: {
        type: String,
        default: "",
        trim: true
    },
    location: {
        type: String,
        default: "",
        trim: true
    },
    bio: {
        type: String,
        default: "",
        trim: true,
        maxlength: [400, "Bio cannot exceed 400 characters"]
    },
    avatar: {
        type: String,
        default: ""
    },
    favourites: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Recipe"
        }
    ],
    portalRole: {
        type: String,
        enum: ["candidate", "recruiter"],
        default: "candidate"
    },
    resumeUrl: {
        type: String,
        default: ""
    },
    resumePublicId: {
        type: String,
        default: ""
    }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);