const mongoose = require("mongoose");

const riderSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        name: { type: String, required: true, trim: true },
        phone: { type: String, default: "", trim: true },
        location: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point"
            },
            coordinates: {
                type: [Number], // [longitude, latitude]
                default: [72.5714, 23.0225]
            }
        },
        available: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

riderSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Rider", riderSchema);
