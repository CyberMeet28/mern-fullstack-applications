const express = require("express");
const mongoose = require("mongoose");
const Provider = require("../models/Provider");
const Appointment = require("../models/Appointment");
const auth = require("../middleware/auth");
const {
    DATE_REGEX,
    isValidTimeZone,
    validateWorkingHours,
    generateSlotsForDate
} = require("../utils/slotGenerator");

const router = express.Router();

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getDateStringInZone = (date, timeZone) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date(date));

    const map = {};
    for (const p of parts) {
        if (p.type !== "literal") map[p.type] = p.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
};

router.use(auth);

// GET /api/providers/me -> Static route before /:id
router.get("/me", async (req, res, next) => {
    try {
        const provider = await Provider.findOne({ userId: req.user.id });
        if (!provider) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        res.status(200).json(provider);
    } catch (err) {
        next(err);
    }
});

// GET /api/providers?search=&service= -> Discover active providers
router.get("/", async (req, res, next) => {
    try {
        const search = String(req.query.search || "").trim();
        const service = String(req.query.service || "").trim();

        const filter = { active: true };
        if (search) {
            const regex = { $regex: escapeRegex(search), $options: "i" };
            filter.$or = [{ displayName: regex }, { service: regex }, { location: regex }];
        }
        if (service && service !== "All") {
            filter.service = { $regex: `^${escapeRegex(service)}$`, $options: "i" };
        }

        const providers = await Provider.find(filter).sort({ createdAt: -1 });
        res.status(200).json(providers);
    } catch (err) {
        next(err);
    }
});

// GET /api/providers/:id
router.get("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid provider ID" });
        }

        const provider = await Provider.findById(req.params.id);
        if (!provider) {
            return res.status(404).json({ message: "Provider not found" });
        }

        res.status(200).json(provider);
    } catch (err) {
        next(err);
    }
});

// GET /api/providers/:id/slots?date=YYYY-MM-DD -> Authoritative backend slot generation
router.get("/:id/slots", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid provider ID" });
        }

        const dateStr = String(req.query.date || "").trim();
        if (!DATE_REGEX.test(dateStr)) {
            return res.status(400).json({ message: "Valid date query parameter (YYYY-MM-DD) is required" });
        }

        const provider = await Provider.findById(req.params.id);
        if (!provider || !provider.active) {
            return res.status(404).json({ message: "Active provider not found" });
        }

        // Fetch active Booked appointments in a +/- 24h window around dateStr
        const [y, m, d] = dateStr.split("-").map(Number);
        const windowStart = new Date(Date.UTC(y, m - 1, d - 1, 0, 0, 0));
        const windowEnd = new Date(Date.UTC(y, m - 1, d + 2, 0, 0, 0));

        const activeBookings = await Appointment.find({
            providerId: provider._id,
            status: "Booked",
            start: { $gte: windowStart, $lt: windowEnd }
        }).select("start");

        const result = generateSlotsForDate({
            provider,
            dateStr,
            bookedStarts: activeBookings.map(b => b.start)
        });

        if (result.error) {
            return res.status(400).json({ message: result.error });
        }

        res.status(200).json({
            providerId: provider._id,
            date: dateStr,
            timezone: provider.timezone,
            slotMinutes: provider.slotMinutes,
            slots: result.slots
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/providers/:id/appointments -> Provider's own bookings & real summary counts
router.get("/:id/appointments", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid provider ID" });
        }

        const provider = await Provider.findById(req.params.id);
        if (!provider) {
            return res.status(404).json({ message: "Provider not found" });
        }

        if (provider.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to view these appointments" });
        }

        const filter = { providerId: provider._id };
        if (req.query.status && req.query.status !== "All") {
            filter.status = req.query.status;
        }

        if (req.query.date && DATE_REGEX.test(String(req.query.date))) {
            const [y, m, d] = String(req.query.date).split("-").map(Number);
            const dayStart = new Date(Date.UTC(y, m - 1, d - 1, 0, 0, 0));
            const dayEnd = new Date(Date.UTC(y, m - 1, d + 2, 0, 0, 0));
            filter.start = { $gte: dayStart, $lt: dayEnd };
        }

        const [appointments, allForCounts] = await Promise.all([
            Appointment.find(filter)
                .populate("customerId", "name email")
                .sort({ start: 1 }),
            Appointment.find({ providerId: provider._id }).select("status start")
        ]);

        const now = new Date();
        const todayStr = getDateStringInZone(now, provider.timezone);

        const filteredAppointments = req.query.date && DATE_REGEX.test(String(req.query.date))
            ? appointments.filter(a => getDateStringInZone(a.start, provider.timezone) === req.query.date)
            : appointments;

        const counts = {
            today: 0,
            upcoming: 0,
            completed: 0,
            cancelled: 0
        };

        for (const item of allForCounts) {
            if (item.status === "Completed") counts.completed += 1;
            else if (item.status === "Cancelled") counts.cancelled += 1;
            else if (item.status === "Booked") {
                if (new Date(item.start) >= now) counts.upcoming += 1;
                if (getDateStringInZone(item.start, provider.timezone) === todayStr) counts.today += 1;
            }
        }

        res.status(200).json({ appointments: filteredAppointments, counts });
    } catch (err) {
        next(err);
    }
});

// POST /api/providers -> Create provider profile for authenticated user
router.post("/", async (req, res, next) => {
    try {
        const existing = await Provider.findOne({ userId: req.user.id });
        if (existing) {
            return res.status(409).json({ message: "You already have a provider profile" });
        }

        const displayName = String(req.body.displayName || "").trim();
        const service = String(req.body.service || "").trim();
        const description = String(req.body.description || "").trim();
        const location = String(req.body.location || "").trim();
        const timezone = String(req.body.timezone || "Asia/Kolkata").trim();
        const slotMinutes = Number(req.body.slotMinutes || 30);
        const workingHours = req.body.workingHours;

        if (!displayName || displayName.length < 2) {
            return res.status(400).json({ message: "Display name must be at least 2 characters" });
        }
        if (!service) {
            return res.status(400).json({ message: "Service name is required" });
        }
        if (!isValidTimeZone(timezone)) {
            return res.status(400).json({ message: "Invalid IANA timezone" });
        }

        if (workingHours !== undefined) {
            const scheduleErr = validateWorkingHours(workingHours, slotMinutes);
            if (scheduleErr) {
                return res.status(400).json({ message: scheduleErr });
            }
        }

        const provider = await Provider.create({
            userId: req.user.id,
            displayName,
            service,
            description,
            location,
            timezone,
            slotMinutes,
            ...(workingHours !== undefined ? { workingHours } : {})
        });

        res.status(201).json(provider);
    } catch (err) {
        next(err);
    }
});

// PUT /api/providers/:id -> Update provider profile & working hours (rejects conflicting changes)
router.put("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid provider ID" });
        }

        const provider = await Provider.findById(req.params.id);
        if (!provider) {
            return res.status(404).json({ message: "Provider not found" });
        }

        if (provider.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this provider profile" });
        }

        const nextTimezone = req.body.timezone !== undefined ? String(req.body.timezone).trim() : provider.timezone;
        const nextSlotMinutes = req.body.slotMinutes !== undefined ? Number(req.body.slotMinutes) : provider.slotMinutes;
        const nextWorkingHours = req.body.workingHours !== undefined ? req.body.workingHours : provider.workingHours;

        if (!isValidTimeZone(nextTimezone)) {
            return res.status(400).json({ message: "Invalid IANA timezone" });
        }

        const scheduleErr = validateWorkingHours(nextWorkingHours, nextSlotMinutes);
        if (scheduleErr) {
            return res.status(400).json({ message: scheduleErr });
        }

        const scheduleChanged =
            req.body.workingHours !== undefined ||
            req.body.slotMinutes !== undefined ||
            req.body.timezone !== undefined;

        if (scheduleChanged) {
            const now = new Date();
            const futureBookings = await Appointment.find({
                providerId: provider._id,
                status: "Booked",
                start: { $gt: now }
            });

            if (futureBookings.length > 0) {
                const candidateProvider = {
                    timezone: nextTimezone,
                    slotMinutes: nextSlotMinutes,
                    workingHours: nextWorkingHours
                };

                for (const booking of futureBookings) {
                    const dateStr = getDateStringInZone(booking.start, nextTimezone);
                    const check = generateSlotsForDate({
                        provider: candidateProvider,
                        dateStr,
                        bookedStarts: [],
                        now: new Date(0)
                    });

                    const stillValid = (check.slots || []).some(
                        s =>
                            new Date(s.start).getTime() === new Date(booking.start).getTime() &&
                            new Date(s.end).getTime() === new Date(booking.end).getTime()
                    );

                    if (!stillValid) {
                        return res.status(409).json({
                            message: "Schedule change conflicts with existing future booked appointments."
                        });
                    }
                }
            }
        }

        if (req.body.displayName !== undefined) {
            const name = String(req.body.displayName).trim();
            if (name.length < 2) {
                return res.status(400).json({ message: "Display name must be at least 2 characters" });
            }
            provider.displayName = name;
        }
        if (req.body.service !== undefined) {
            const service = String(req.body.service).trim();
            if (!service) return res.status(400).json({ message: "Service name is required" });
            provider.service = service;
        }
        if (req.body.description !== undefined) provider.description = String(req.body.description).trim();
        if (req.body.location !== undefined) provider.location = String(req.body.location).trim();
        if (req.body.active !== undefined) provider.active = Boolean(req.body.active);

        provider.timezone = nextTimezone;
        provider.slotMinutes = nextSlotMinutes;
        provider.workingHours = nextWorkingHours;

        await provider.save();
        res.status(200).json(provider);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
