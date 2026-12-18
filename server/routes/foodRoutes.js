const express = require("express");
const mongoose = require("mongoose");
const Restaurant = require("../models/Restaurant");
const Rider = require("../models/Rider");
const FoodOrder = require("../models/FoodOrder");
const auth = require("../middleware/auth");

const router = express.Router();

const ORDER_STATUSES = FoodOrder.ORDER_STATUSES;

const validateCoords = (lng, lat) => {
    const lo = Number(lng);
    const la = Number(lat);
    if (Number.isNaN(lo) || Number.isNaN(la) || lo < -180 || lo > 180 || la < -90 || la > 90) {
        return null;
    }
    return [lo, la];
};

router.use(auth);

// GET /api/food/restaurants/nearby?lat=&lng= -> Geospatial discovery
router.get("/restaurants/nearby", async (req, res, next) => {
    try {
        const { lat, lng, maxDistance } = req.query;
        if (lat !== undefined && lng !== undefined && lat !== "" && lng !== "") {
            const coords = validateCoords(lng, lat);
            if (!coords) {
                return res.status(400).json({ message: "Invalid latitude or longitude" });
            }
            const dist = Math.min(100000, Math.max(500, Number(maxDistance) || 25000));
            const restaurants = await Restaurant.find({
                location: {
                    $near: {
                        $geometry: { type: "Point", coordinates: coords },
                        $maxDistance: dist
                    }
                }
            });
            return res.status(200).json(restaurants);
        }

        const restaurants = await Restaurant.find().sort({ createdAt: -1 });
        res.status(200).json(restaurants);
    } catch (err) {
        next(err);
    }
});

// GET /api/food/restaurants/me
router.get("/restaurants/me", async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ ownerId: req.user.id });
        if (!restaurant) return res.status(404).json({ message: "Restaurant profile not found" });
        res.status(200).json(restaurant);
    } catch (err) {
        next(err);
    }
});

// POST /api/food/restaurants -> Create or update restaurant profile
router.post("/restaurants", async (req, res, next) => {
    try {
        const name = String(req.body.name || "").trim();
        const cuisine = String(req.body.cuisine || "Multi-Cuisine").trim();
        const address = String(req.body.address || "").trim();
        const coords = validateCoords(req.body.lng ?? 72.5714, req.body.lat ?? 23.0225);

        if (!name) return res.status(400).json({ message: "Restaurant name is required" });
        if (!coords) return res.status(400).json({ message: "Valid coordinates are required" });

        let restaurant = await Restaurant.findOne({ ownerId: req.user.id });
        if (restaurant) {
            restaurant.name = name;
            restaurant.cuisine = cuisine;
            restaurant.address = address;
            restaurant.location = { type: "Point", coordinates: coords };
            await restaurant.save();
            return res.status(200).json(restaurant);
        }

        restaurant = await Restaurant.create({
            ownerId: req.user.id,
            name,
            cuisine,
            address,
            location: { type: "Point", coordinates: coords }
        });

        res.status(201).json(restaurant);
    } catch (err) {
        next(err);
    }
});

// POST /api/food/restaurants/me/menu -> Add menu item
router.post("/restaurants/me/menu", async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ ownerId: req.user.id });
        if (!restaurant) return res.status(404).json({ message: "Create your restaurant profile first" });

        const name = String(req.body.name || "").trim();
        const price = Number(req.body.price);
        const description = String(req.body.description || "").trim();

        if (!name || Number.isNaN(price) || price < 1) {
            return res.status(400).json({ message: "Menu item name and valid price (>= 1) are required" });
        }

        restaurant.menu.push({ name, price, description, available: true });
        await restaurant.save();
        res.status(201).json(restaurant);
    } catch (err) {
        next(err);
    }
});

// PUT /api/food/restaurants/me/menu/:itemId -> Edit menu item
router.put("/restaurants/me/menu/:itemId", async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ ownerId: req.user.id });
        if (!restaurant) return res.status(404).json({ message: "Restaurant not found" });

        const item = restaurant.menu.id(req.params.itemId);
        if (!item) return res.status(404).json({ message: "Menu item not found" });

        if (req.body.name !== undefined) item.name = String(req.body.name).trim();
        if (req.body.price !== undefined) {
            const p = Number(req.body.price);
            if (Number.isNaN(p) || p < 1) return res.status(400).json({ message: "Invalid price" });
            item.price = p;
        }
        if (req.body.description !== undefined) item.description = String(req.body.description).trim();
        if (req.body.available !== undefined) item.available = Boolean(req.body.available);

        await restaurant.save();
        res.status(200).json(restaurant);
    } catch (err) {
        next(err);
    }
});

// GET /api/food/restaurants/me/orders -> Incoming orders for restaurant owner
router.get("/restaurants/me/orders", async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ ownerId: req.user.id });
        if (!restaurant) return res.status(404).json({ message: "Restaurant profile not found" });

        const orders = await FoodOrder.find({ restaurantId: restaurant._id })
            .populate("customerId", "name email")
            .populate("riderId", "name phone location")
            .sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (err) {
        next(err);
    }
});

// Rider routes
router.get("/riders/me", async (req, res, next) => {
    try {
        const rider = await Rider.findOne({ userId: req.user.id });
        if (!rider) return res.status(404).json({ message: "Rider profile not found" });
        res.status(200).json(rider);
    } catch (err) {
        next(err);
    }
});

router.post("/riders", async (req, res, next) => {
    try {
        const name = String(req.body.name || "").trim();
        const phone = String(req.body.phone || "").trim();
        const coords = validateCoords(req.body.lng ?? 72.5714, req.body.lat ?? 23.0225);

        if (!name) return res.status(400).json({ message: "Rider name is required" });
        if (!coords) return res.status(400).json({ message: "Valid coordinates are required" });

        let rider = await Rider.findOne({ userId: req.user.id });
        if (rider) {
            rider.name = name;
            rider.phone = phone;
            rider.location = { type: "Point", coordinates: coords };
            await rider.save();
            return res.status(200).json(rider);
        }

        rider = await Rider.create({
            userId: req.user.id,
            name,
            phone,
            location: { type: "Point", coordinates: coords },
            available: true
        });
        res.status(201).json(rider);
    } catch (err) {
        next(err);
    }
});

router.patch("/riders/me/availability", async (req, res, next) => {
    try {
        const rider = await Rider.findOne({ userId: req.user.id });
        if (!rider) return res.status(404).json({ message: "Rider profile not found" });

        rider.available = Boolean(req.body.available);
        await rider.save();
        res.status(200).json(rider);
    } catch (err) {
        next(err);
    }
});

router.patch("/riders/me/location", async (req, res, next) => {
    try {
        const coords = validateCoords(req.body.lng, req.body.lat);
        if (!coords) return res.status(400).json({ message: "Valid lat and lng are required" });

        const rider = await Rider.findOneAndUpdate(
            { userId: req.user.id },
            { $set: { location: { type: "Point", coordinates: coords } } },
            { new: true }
        );
        if (!rider) return res.status(404).json({ message: "Rider profile not found" });

        const activeOrders = await FoodOrder.find({
            riderId: rider._id,
            status: { $in: ["Accepted", "Preparing", "Picked Up"] }
        }).select("_id");

        const io = req.app.get("io");
        if (io) {
            for (const ord of activeOrders) {
                io.to(`food_order:${ord._id}`).emit("riderLocation", {
                    orderId: String(ord._id),
                    coordinates: coords
                });
            }
        }

        res.status(200).json(rider);
    } catch (err) {
        next(err);
    }
});

router.get("/riders/me/orders", async (req, res, next) => {
    try {
        const rider = await Rider.findOne({ userId: req.user.id });
        if (!rider) return res.status(404).json({ message: "Rider profile not found" });

        const orders = await FoodOrder.find({ riderId: rider._id })
            .populate("restaurantId", "name address location")
            .populate("customerId", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (err) {
        next(err);
    }
});

// POST /api/food/orders -> Place order using server-stored menu prices
router.post("/orders", async (req, res, next) => {
    try {
        const { restaurantId, items, deliveryAddress } = req.body;
        if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
            return res.status(400).json({ message: "Valid restaurantId is required" });
        }
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "Order items are required" });
        }

        const restaurant = await Restaurant.findById(restaurantId);
        if (!restaurant) return res.status(404).json({ message: "Restaurant not found" });

        const orderItems = [];
        let total = 0;

        for (const reqItem of items) {
            const qty = Number(reqItem.qty);
            if (!Number.isInteger(qty) || qty < 1) {
                return res.status(400).json({ message: "Quantities must be positive integers" });
            }
            const menuItem = restaurant.menu.id(reqItem.menuItemId);
            if (!menuItem || !menuItem.available) {
                return res.status(400).json({ message: "Selected menu item is unavailable" });
            }
            orderItems.push({
                menuItemId: menuItem._id,
                name: menuItem.name,
                price: menuItem.price,
                qty
            });
            total += menuItem.price * qty;
        }

        const order = await FoodOrder.create({
            customerId: req.user.id,
            restaurantId: restaurant._id,
            items: orderItems,
            total,
            deliveryAddress: String(deliveryAddress || "").trim(),
            status: "Placed"
        });

        const populated = await FoodOrder.findById(order._id)
            .populate("restaurantId", "name address location")
            .populate("riderId", "name phone location");

        res.status(201).json(populated);
    } catch (err) {
        next(err);
    }
});

// GET /api/food/orders/mine -> Customer's own orders
router.get("/orders/mine", async (req, res, next) => {
    try {
        const orders = await FoodOrder.find({ customerId: req.user.id })
            .populate("restaurantId", "name address location")
            .populate("riderId", "name phone location")
            .sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/food/orders/:id/status -> Enforce exact order progression & atomic rider assignment
router.patch("/orders/:id/status", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const nextStatus = req.body.status;
        if (!ORDER_STATUSES.includes(nextStatus)) {
            return res.status(400).json({ message: "Invalid order status" });
        }

        const order = await FoodOrder.findById(req.params.id)
            .populate("restaurantId")
            .populate("riderId");

        if (!order) return res.status(404).json({ message: "Order not found" });

        const currentIndex = ORDER_STATUSES.indexOf(order.status);
        const nextIndex = ORDER_STATUSES.indexOf(nextStatus);

        if (nextIndex !== currentIndex + 1) {
            return res.status(400).json({
                message: `Invalid status transition from ${order.status} to ${nextStatus}`
            });
        }

        const isOwner = order.restaurantId?.ownerId?.toString() === req.user.id;
        const isAssignedRider = order.riderId?.userId?.toString() === req.user.id;

        if (["Accepted", "Preparing"].includes(nextStatus)) {
            if (!isOwner) {
                return res.status(403).json({ message: "Only the restaurant owner can accept or prepare this order" });
            }
            // Atomically assign an available rider when moving to Preparing if not yet assigned
            if (nextStatus === "Preparing" && !order.riderId) {
                const claimedRider = await Rider.findOneAndUpdate(
                    { available: true },
                    { $set: { available: false } },
                    { new: true }
                );
                if (claimedRider) {
                    order.riderId = claimedRider._id;
                }
            }
        } else if (["Picked Up", "Delivered"].includes(nextStatus)) {
            if (!isAssignedRider) {
                return res.status(403).json({ message: "Only the assigned delivery partner can update pickup/delivery" });
            }
            if (nextStatus === "Delivered" && order.riderId) {
                await Rider.updateOne({ _id: order.riderId._id }, { $set: { available: true } });
            }
        }

        order.status = nextStatus;
        await order.save();

        const populated = await FoodOrder.findById(order._id)
            .populate("restaurantId", "name address location")
            .populate("riderId", "name phone location");

        const io = req.app.get("io");
        if (io) {
            io.to(`food_order:${order._id}`).emit("orderUpdate", populated);
        }

        res.status(200).json(populated);
    } catch (err) {
        next(err);
    }
});

// POST /api/food/orders/:id/rating -> Customer rates a delivered order
router.post("/orders/:id/rating", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid order ID" });
        }

        const order = await FoodOrder.findById(req.params.id);
        if (!order) return res.status(404).json({ message: "Order not found" });

        if (order.customerId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to rate this order" });
        }
        if (order.status !== "Delivered") {
            return res.status(400).json({ message: "Only delivered orders can be rated" });
        }

        const rating = Number(req.body.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ message: "Rating must be an integer between 1 and 5" });
        }

        order.rating = rating;
        order.review = String(req.body.review || "").trim();
        await order.save();

        res.status(200).json(order);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
