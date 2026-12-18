const mongoose = require("mongoose");

const invoiceItemSchema = new mongoose.Schema(
    {
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "InventoryProduct",
            required: true
        },
        name: { type: String, required: true },
        sku: { type: String, required: true },
        qty: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true, min: 0 },
        gstRate: { type: Number, required: true, min: 0 },
        lineTax: { type: Number, required: true, min: 0 },
        lineTotal: { type: Number, required: true, min: 0 }
    },
    { _id: false }
);

const invoiceSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        number: {
            type: String,
            required: true,
            unique: true
        },
        customer: {
            name: { type: String, required: [true, "Customer name is required"], trim: true },
            phone: { type: String, default: "", trim: true },
            email: { type: String, default: "", trim: true },
            address: { type: String, default: "", trim: true }
        },
        items: {
            type: [invoiceItemSchema],
            required: true
        },
        subtotal: { type: Number, required: true, min: 0 },
        tax: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Invoice", invoiceSchema);
