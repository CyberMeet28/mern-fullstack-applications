const express = require("express");
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const auth = require("../middleware/auth");

const router = express.Router();

// Logged-in user: Create a new order
router.post("/", auth, async (req, res) => {
    try {
        const { items } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "Order items are required" });
        }

        // Combine duplicate product entries and validate quantities
        const qtyByProduct = new Map();

        for (const item of items) {
            if (!item || !mongoose.Types.ObjectId.isValid(item.product)) {
                return res.status(400).json({ message: "Invalid product ID" });
            }

            const qty = Number(item.qty);
            if (typeof item.qty === "boolean" || !Number.isInteger(qty) || qty <= 0) {
                return res.status(400).json({
                    message: "Quantity must be a positive integer"
                });
            }

            const id = String(item.product);
            qtyByProduct.set(id, (qtyByProduct.get(id) || 0) + qty);
        }

        const orderItems = [];
        let totalAmount = 0;

        // Verify product availability, stock and read real prices from DB
        for (const [productId, qty] of qtyByProduct.entries()) {
            const product = await Product.findById(productId);

            if (!product) {
                return res.status(404).json({ message: "Product not found" });
            }

            if (product.stock < qty) {
                return res.status(400).json({
                    message: `Insufficient stock for ${product.name}`
                });
            }

            orderItems.push({
                product: product._id,
                qty,
                price: product.price
            });

            totalAmount += product.price * qty;
        }

        // Deduct stock safely using atomic stock check
        const deducted = [];
        for (const item of orderItems) {
            const updated = await Product.findOneAndUpdate(
                { _id: item.product, stock: { $gte: item.qty } },
                { $inc: { stock: -item.qty } },
                { new: true }
            );

            if (!updated) {
                // Restore any stock deducted earlier in this loop
                for (const prev of deducted) {
                    await Product.updateOne(
                        { _id: prev.product },
                        { $inc: { stock: prev.qty } }
                    );
                }

                return res.status(400).json({
                    message: "Insufficient stock for one or more products"
                });
            }

            deducted.push(item);
        }

        const order = await Order.create({
            user: req.user.id,
            items: orderItems,
            totalAmount,
            status: "pending"
        });

        res.status(201).json(order);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Logged-in user: Get only my orders
router.get("/my", auth, async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user.id })
            .populate("items.product", "name image category")
            .sort({ createdAt: -1 });

        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
