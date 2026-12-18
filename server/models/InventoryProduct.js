const mongoose = require("mongoose");

const inventoryProductSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        name: {
            type: String,
            required: [true, "Product name is required"],
            trim: true
        },
        sku: {
            type: String,
            required: [true, "SKU is required"],
            unique: true,
            uppercase: true,
            trim: true
        },
        price: {
            type: Number,
            required: true,
            min: [0, "Price must be 0 or greater"]
        },
        gstRate: {
            type: Number,
            required: true,
            default: 18,
            min: [0, "GST rate must be between 0 and 100"],
            max: [100, "GST rate must be between 0 and 100"]
        },
        stock: {
            type: Number,
            required: true,
            default: 0,
            min: [0, "Stock cannot be negative"]
        },
        reorderLevel: {
            type: Number,
            required: true,
            default: 5,
            min: [0, "Reorder level cannot be negative"]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("InventoryProduct", inventoryProductSchema);
