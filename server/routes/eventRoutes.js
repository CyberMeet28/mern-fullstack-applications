const express = require("express");
const mongoose = require("mongoose");
const Event = require("../models/Event");
const EventRegistration = require("../models/EventRegistration");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.use(auth);

// GET /api/events -> List all events ordered by upcoming date
router.get("/", async (req, res, next) => {
    try {
        const events = await Event.find().sort({ date: 1, createdAt: -1 });
        res.status(200).json(events);
    } catch (err) {
        next(err);
    }
});

// GET /api/events/:id -> Get single event details and recent registrations list
router.get("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const event = await Event.findById(req.params.id);
        if (!event) {
            return res.status(404).json({ message: "Event not found" });
        }

        const registrations = await EventRegistration.find({ event: event._id })
            .select("name email createdAt")
            .sort({ createdAt: -1 });

        res.status(200).json({
            event,
            registrations
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/events -> Admin only: Create a new event
router.post("/", admin, async (req, res, next) => {
    try {
        const title = String(req.body.title || "").trim();
        const description = String(req.body.description || "").trim();
        const location = String(req.body.location || "").trim();
        const rawDate = req.body.date;
        const seats = Number(req.body.totalSeats);

        if (!title || title.length < 3) {
            return res.status(400).json({ message: "Event title must be at least 3 characters" });
        }
        if (!description) {
            return res.status(400).json({ message: "Event description is required" });
        }
        if (!location) {
            return res.status(400).json({ message: "Event location is required" });
        }

        const parsedDate = new Date(rawDate);
        if (!rawDate || Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: "A valid event date is required" });
        }

        if (typeof req.body.totalSeats === "boolean" || !Number.isInteger(seats) || seats < 1) {
            return res.status(400).json({ message: "Total seats must be a whole number of at least 1" });
        }

        const created = await Event.create({
            title,
            description,
            location,
            date: parsedDate,
            totalSeats: seats,
            availableSeats: seats
        });

        res.status(201).json(created);
    } catch (err) {
        next(err);
    }
});

// POST /api/events/:id/register -> Register attendee with duplicate-email and atomic seat limit enforcement
router.post("/:id/register", async (req, res, next) => {
    try {
        const eventId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const name = String(req.body.name || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();

        if (!name || name.length < 2) {
            return res.status(400).json({ message: "Name must be at least 2 characters" });
        }
        if (!email || !EMAIL_REGEX.test(email)) {
            return res.status(400).json({ message: "Please enter a valid email address" });
        }

        const eventExists = await Event.findById(eventId);
        if (!eventExists) {
            return res.status(404).json({ message: "Event not found" });
        }

        const alreadyRegistered = await EventRegistration.findOne({
            event: eventId,
            email
        });
        if (alreadyRegistered) {
            return res.status(409).json({
                message: "This email is already registered for this event"
            });
        }

        // Atomic seat decrement ensures concurrent requests cannot overbook
        const reservedEvent = await Event.findOneAndUpdate(
            { _id: eventId, availableSeats: { $gt: 0 } },
            { $inc: { availableSeats: -1 } },
            { new: true }
        );

        if (!reservedEvent) {
            return res.status(409).json({
                message: "All seats are filled for this event"
            });
        }

        try {
            const registration = await EventRegistration.create({
                event: reservedEvent._id,
                user: req.user.id,
                name,
                email
            });

            return res.status(201).json({
                message: "Registration confirmed",
                registration,
                event: reservedEvent
            });
        } catch (createErr) {
            // Rollback reserved seat if unique email index or validation failed concurrently
            await Event.findByIdAndUpdate(reservedEvent._id, {
                $inc: { availableSeats: 1 }
            });

            if (createErr.code === 11000) {
                return res.status(409).json({
                    message: "This email is already registered for this event"
                });
            }
            throw createErr;
        }
    } catch (err) {
        next(err);
    }
});

module.exports = router;
