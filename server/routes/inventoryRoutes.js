const express = require("express");
const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");
const { Parser } = require("json2csv");
const InventoryProduct = require("../models/InventoryProduct");
const Invoice = require("../models/Invoice");
const auth = require("../middleware/auth");

const router = express.Router();

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const buildDateRange = (fromStr, toStr) => {
    const filter = {};
    if (fromStr || toStr) {
        filter.createdAt = {};
        if (fromStr) {
            const fromDate = new Date(fromStr);
            if (!Number.isNaN(fromDate.getTime())) {
                filter.createdAt.$gte = fromDate;
            }
        }
        if (toStr) {
            const toDate = new Date(toStr);
            if (!Number.isNaN(toDate.getTime())) {
                toDate.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = toDate;
            }
        }
        if (Object.keys(filter.createdAt).length === 0) {
            delete filter.createdAt;
        }
    }
    return filter;
};

router.use(auth);

// GET /api/inventory/products/low-stock -> Static route before /:id
router.get("/products/low-stock", async (req, res, next) => {
    try {
        const products = await InventoryProduct.find({
            userId: req.user.id,
            $expr: { $lte: ["$stock", "$reorderLevel"] }
        }).sort({ stock: 1 });

        res.status(200).json(products);
    } catch (err) {
        next(err);
    }
});

// GET /api/inventory/products
router.get("/products", async (req, res, next) => {
    try {
        const products = await InventoryProduct.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.status(200).json(products);
    } catch (err) {
        next(err);
    }
});

// POST /api/inventory/products
router.post("/products", async (req, res, next) => {
    try {
        const name = String(req.body.name || "").trim();
        const sku = String(req.body.sku || "").trim().toUpperCase();
        const price = Number(req.body.price);
        const gstRate = req.body.gstRate !== undefined ? Number(req.body.gstRate) : 18;
        const stock = Number(req.body.stock);
        const reorderLevel = req.body.reorderLevel !== undefined ? Number(req.body.reorderLevel) : 5;

        if (!name || !sku) {
            return res.status(400).json({ message: "Product name and SKU are required" });
        }
        if (Number.isNaN(price) || price < 0) {
            return res.status(400).json({ message: "Price must be 0 or greater" });
        }
        if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 100) {
            return res.status(400).json({ message: "GST rate must be between 0 and 100" });
        }
        if (!Number.isInteger(stock) || stock < 0) {
            return res.status(400).json({ message: "Stock must be a non-negative integer" });
        }
        if (!Number.isInteger(reorderLevel) || reorderLevel < 0) {
            return res.status(400).json({ message: "Reorder level must be a non-negative integer" });
        }

        const product = await InventoryProduct.create({
            userId: req.user.id,
            name,
            sku,
            price,
            gstRate,
            stock,
            reorderLevel
        });

        res.status(201).json(product);
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "A product with this SKU already exists" });
        }
        next(err);
    }
});

// PUT /api/inventory/products/:id
router.put("/products/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await InventoryProduct.findById(req.params.id);
        if (!product) return res.status(404).json({ message: "Product not found" });
        if (product.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this product" });
        }

        if (req.body.name !== undefined) product.name = String(req.body.name).trim();
        if (req.body.sku !== undefined) product.sku = String(req.body.sku).trim().toUpperCase();
        if (req.body.price !== undefined) {
            const p = Number(req.body.price);
            if (Number.isNaN(p) || p < 0) return res.status(400).json({ message: "Invalid price" });
            product.price = p;
        }
        if (req.body.gstRate !== undefined) {
            const g = Number(req.body.gstRate);
            if (Number.isNaN(g) || g < 0 || g > 100) return res.status(400).json({ message: "Invalid GST rate" });
            product.gstRate = g;
        }
        if (req.body.stock !== undefined) {
            const s = Number(req.body.stock);
            if (!Number.isInteger(s) || s < 0) return res.status(400).json({ message: "Invalid stock" });
            product.stock = s;
        }
        if (req.body.reorderLevel !== undefined) {
            const r = Number(req.body.reorderLevel);
            if (!Number.isInteger(r) || r < 0) return res.status(400).json({ message: "Invalid reorder level" });
            product.reorderLevel = r;
        }

        await product.save();
        res.status(200).json(product);
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "A product with this SKU already exists" });
        }
        next(err);
    }
});

// DELETE /api/inventory/products/:id
router.delete("/products/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await InventoryProduct.findById(req.params.id);
        if (!product) return res.status(404).json({ message: "Product not found" });
        if (product.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this product" });
        }

        await product.deleteOne();
        res.status(200).json({ message: "Product deleted successfully" });
    } catch (err) {
        next(err);
    }
});

// POST /api/inventory/invoices -> Atomic MongoDB transaction (create invoice + deduct stock)
router.post("/invoices", async (req, res, next) => {
    const session = await mongoose.startSession();
    try {
        const { customer, items } = req.body;
        if (!customer || !String(customer.name || "").trim()) {
            return res.status(400).json({ message: "Customer name is required" });
        }
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "At least one invoice item is required" });
        }

        const qtyByProduct = new Map();
        for (const item of items) {
            if (!item || !mongoose.Types.ObjectId.isValid(item.productId)) {
                return res.status(400).json({ message: "Invalid product ID in invoice items" });
            }
            const qty = Number(item.qty);
            if (!Number.isInteger(qty) || qty < 1) {
                return res.status(400).json({ message: "Item quantities must be positive integers" });
            }
            const key = String(item.productId);
            qtyByProduct.set(key, (qtyByProduct.get(key) || 0) + qty);
        }

        let createdInvoice = null;

        await session.withTransaction(async () => {
            const invoiceItems = [];
            let subtotal = 0;
            let totalTax = 0;

            for (const [productId, qty] of qtyByProduct.entries()) {
                // Atomic conditional stock decrement inside transaction
                const product = await InventoryProduct.findOneAndUpdate(
                    { _id: productId, userId: req.user.id, stock: { $gte: qty } },
                    { $inc: { stock: -qty } },
                    { new: true, session }
                );

                if (!product) {
                    const exists = await InventoryProduct.findById(productId).session(session);
                    const err = new Error(
                        exists
                            ? `Insufficient stock for ${exists.name} (available: ${exists.stock})`
                            : "Inventory product not found"
                    );
                    err.statusCode = exists ? 400 : 404;
                    throw err;
                }

                const lineSubtotal = round2(product.price * qty);
                const lineTax = round2((lineSubtotal * product.gstRate) / 100);
                const lineTotal = round2(lineSubtotal + lineTax);

                subtotal = round2(subtotal + lineSubtotal);
                totalTax = round2(totalTax + lineTax);

                invoiceItems.push({
                    productId: product._id,
                    name: product.name,
                    sku: product.sku,
                    qty,
                    price: product.price,
                    gstRate: product.gstRate,
                    lineTax,
                    lineTotal
                });
            }

            const grandTotal = round2(subtotal + totalTax);
            const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
            const randPart = Math.floor(1000 + Math.random() * 9000);

            const docs = await Invoice.create(
                [
                    {
                        userId: req.user.id,
                        number: `INV-${datePart}-${randPart}`,
                        customer: {
                            name: String(customer.name).trim(),
                            phone: String(customer.phone || "").trim(),
                            email: String(customer.email || "").trim(),
                            address: String(customer.address || "").trim()
                        },
                        items: invoiceItems,
                        subtotal,
                        tax: totalTax,
                        total: grandTotal
                    }
                ],
                { session }
            );

            createdInvoice = docs[0];
        });

        res.status(201).json(createdInvoice);
    } catch (err) {
        const msg = String(err?.message || "");
        if (
            msg.includes("Transaction numbers are only allowed on a replica set") ||
            msg.includes("does not support retryable writes")
        ) {
            return res.status(503).json({
                message: "MongoDB transactions require a replica set or MongoDB Atlas. Configure MONGO_URI as a replica set to create atomic invoices."
            });
        }
        next(err);
    } finally {
        await session.endSession();
    }
});

// GET /api/inventory/invoices
router.get("/invoices", async (req, res, next) => {
    try {
        const invoices = await Invoice.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.status(200).json(invoices);
    } catch (err) {
        next(err);
    }
});

// GET /api/inventory/invoices/:id/pdf -> Generate downloadable GST Invoice PDF via PDFKit
router.get("/invoices/:id/pdf", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid invoice ID" });
        }

        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) return res.status(404).json({ message: "Invoice not found" });
        if (invoice.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to download this invoice" });
        }

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=${invoice.number}.pdf`);

        const doc = new PDFDocument({ margin: 45 });
        doc.pipe(res);

        doc.fontSize(20).text("TAX INVOICE (GST)", { align: "center" });
        doc.moveDown(0.5);
        doc.fontSize(11).text(`Invoice Number: ${invoice.number}`);
        doc.text(`Date: ${new Date(invoice.createdAt).toLocaleString("en-IN")}`);
        doc.text(`Customer: ${invoice.customer.name}`);
        if (invoice.customer.phone) doc.text(`Phone: ${invoice.customer.phone}`);
        if (invoice.customer.email) doc.text(`Email: ${invoice.customer.email}`);
        if (invoice.customer.address) doc.text(`Address: ${invoice.customer.address}`);

        doc.moveDown(1);
        doc.fontSize(11).text("Item | SKU | Qty | Price | GST% | Tax | Line Total", { underline: true });
        doc.moveDown(0.4);

        for (const item of invoice.items) {
            doc.text(
                `${item.name} (${item.sku}) | Qty: ${item.qty} | Rs.${item.price.toFixed(2)} | GST ${item.gstRate}% | Tax: Rs.${item.lineTax.toFixed(2)} | Total: Rs.${item.lineTotal.toFixed(2)}`
            );
        }

        doc.moveDown(1);
        doc.fontSize(12).text(`Subtotal: Rs.${invoice.subtotal.toFixed(2)}`, { align: "right" });
        doc.text(`Total GST: Rs.${invoice.tax.toFixed(2)}`, { align: "right" });
        doc.fontSize(14).text(`Grand Total: Rs.${invoice.total.toFixed(2)}`, { align: "right" });

        doc.end();
    } catch (err) {
        next(err);
    }
});

// GET /api/inventory/reports/sales?from=&to=
router.get("/reports/sales", async (req, res, next) => {
    try {
        const rangeFilter = buildDateRange(req.query.from, req.query.to);
        const match = {
            userId: new mongoose.Types.ObjectId(req.user.id),
            ...rangeFilter
        };

        const [summaryArr, dailyArr] = await Promise.all([
            Invoice.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: null,
                        totalRevenue: { $sum: "$total" },
                        totalTax: { $sum: "$tax" },
                        invoiceCount: { $sum: 1 }
                    }
                }
            ]),
            Invoice.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                        sales: { $sum: "$total" },
                        tax: { $sum: "$tax" },
                        invoices: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ])
        ]);

        const summary = summaryArr[0] || { totalRevenue: 0, totalTax: 0, invoiceCount: 0 };

        res.status(200).json({
            totalRevenue: round2(summary.totalRevenue || 0),
            totalTax: round2(summary.totalTax || 0),
            invoiceCount: summary.invoiceCount || 0,
            daily: dailyArr.map(d => ({
                date: d._id,
                sales: round2(d.sales),
                tax: round2(d.tax),
                invoices: d.invoices
            }))
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/inventory/reports/sales/csv?from=&to=
router.get("/reports/sales/csv", async (req, res, next) => {
    try {
        const rangeFilter = buildDateRange(req.query.from, req.query.to);
        const invoices = await Invoice.find({ userId: req.user.id, ...rangeFilter }).sort({ createdAt: -1 }).lean();

        const rows = invoices.map(inv => ({
            InvoiceNumber: inv.number,
            Date: new Date(inv.createdAt).toISOString(),
            Customer: inv.customer?.name || "",
            Subtotal: inv.subtotal,
            Tax: inv.tax,
            Total: inv.total
        }));

        const parser = new Parser({ fields: ["InvoiceNumber", "Date", "Customer", "Subtotal", "Tax", "Total"] });
        const csv = parser.parse(rows);

        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", "attachment; filename=sales-report.csv");
        res.status(200).send(csv);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
