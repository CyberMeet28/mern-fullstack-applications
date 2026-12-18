const mongoose = require("mongoose");

const ORDER_STATUSES = ["Placed", "Accepted", "Preparing", "Picked Up", "Delivered"];

const foodOrderSchema = new mongoose.Schema(
    {
        customerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        restaurantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Restaurant",
            required: true
        },
        riderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Rider",
            default: null
        },
        items: [
            {
                menuItemId: { type: mongoose.Schema.Types.ObjectId, required: true },
                name: { type: String, required: true },
                price: { type: Number, required: true, min: 0 },
                qty: { type: Number, required: true, min: 1 }
            }
        ],
        total: {
            type: Number,
            required: true,
            min: 0
        },
        deliveryAddress: {
            type: String,
            default: "",
            trim: true
        },
        status: {
            type: String,
            enum: ORDER_STATUSES,
            default: "Placed"
        },
        rating: {
            type: Number,
            min: 1,
            max: 5,
            default: null
        },
        review: {
            type: String,
            default: "",
            trim: true
        }
    },
    { timestamps: true }
);

foodOrderSchema.statics.ORDER_STATUSES = ORDER_STATUSES;

module.exports = mongoose.model("FoodOrder", foodOrderSchema);
