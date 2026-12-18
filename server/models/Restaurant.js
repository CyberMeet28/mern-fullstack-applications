const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 },
    description: { type: String, default: "", trim: true },
    available: { type: Boolean, default: true }
});

const restaurantSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        name: { type: String, required: [true, "Restaurant name is required"], trim: true },
        cuisine: { type: String, default: "Multi-Cuisine", trim: true },
        address: { type: String, default: "", trim: true },
        location: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point"
            },
            coordinates: {
                type: [Number], // [longitude, latitude]
                required: true
            }
        },
        menu: {
            type: [menuItemSchema],
            default: []
        }
    },
    { timestamps: true }
);

restaurantSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Restaurant", restaurantSchema);
