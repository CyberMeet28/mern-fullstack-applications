const express = require("express");
const Product = require("../models/Product");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");

const router = express.Router();

// Public: Get all products (optional category filter)
router.get("/", async (req, res) => {
    try {
        const filter = {};

        if (req.query.category && req.query.category !== "All") {
            filter.category = req.query.category;
        }

        const products = await Product.find(filter).sort({ createdAt: -1 });
        res.json(products);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Public: Get single product by ID
router.get("/:id", async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json(product);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Admin only: Create product
router.post("/", auth, admin, async (req, res) => {
    try {
        const { name, price, description, image, stock, category } = req.body;

        if (!name || !description || !category || price === undefined || stock === undefined) {
            return res.status(400).json({
                message: "Name, price, description, stock and category are required"
            });
        }

        const parsedPrice = Number(price);
        const parsedStock = Number(stock);

        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            return res.status(400).json({ message: "Price must be a non-negative number" });
        }

        if (!Number.isInteger(parsedStock) || parsedStock < 0) {
            return res.status(400).json({ message: "Stock must be a non-negative integer" });
        }

        const product = await Product.create({
            name,
            price: parsedPrice,
            description,
            image: image || "",
            stock: parsedStock,
            category
        });

        res.status(201).json(product);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Admin only: Update product
router.put("/:id", auth, admin, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        const { name, price, description, image, stock, category } = req.body;

        if (name !== undefined) product.name = name;
        if (description !== undefined) product.description = description;
        if (image !== undefined) product.image = image;
        if (category !== undefined) product.category = category;

        if (price !== undefined) {
            const parsedPrice = Number(price);
            if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
                return res.status(400).json({ message: "Price must be a non-negative number" });
            }
            product.price = parsedPrice;
        }

        if (stock !== undefined) {
            const parsedStock = Number(stock);
            if (!Number.isInteger(parsedStock) || parsedStock < 0) {
                return res.status(400).json({ message: "Stock must be a non-negative integer" });
            }
            product.stock = parsedStock;
        }

        await product.save();
        res.json(product);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Admin only: Delete product
router.delete("/:id", auth, admin, async (req, res) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json({ message: "Product deleted successfully" });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
