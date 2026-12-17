const express = require("express");
const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Provider = require("../models/Provider");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { generateSlotsForDate } = require("../utils/slotGenerator");
const { sendAppointmentEmail, formatInZone } = require("../services/reminderService");

const router = express.Router();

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

const validateSlotAgainstProvider = (provider, startIso) => {
    const startDate = new Date(startIso);
    if (Number.isNaN(startDate.getTime())) {
        return { error: "Invalid appointment start date/time" };
    }
    if (startDate.getTime() <= Date.now()) {
        return { error: "Cannot book a time slot in the past" };
    }

    const dateStr = getDateStringInZone(startDate, provider.timezone);
    const result = generateSlotsForDate({
        provider,
        dateStr,
        bookedStarts: [],
        now: new Date()
    });

    if (result.error) {
        return { error: result.error };
    }

    const matchedSlot = (result.slots || []).find(
        s => new Date(s.start).getTime() === startDate.getTime()
    );

    if (!matchedSlot) {
        return { error: "Selected time slot does not match provider's working hours or falls in a break" };
    }

    return {
        start: new Date(matchedSlot.start),
        end: new Date(matchedSlot.end)
    };
};

router.use(auth);

// GET /api/appointments/mine -> Static route before /:id
router.get("/mine", async (req, res, next) => {
    try {
        const appointments = await Appointment.find({ customerId: req.user.id })
            .populate("providerId", "displayName service location timezone slotMinutes")
            .sort({ start: 1 });

        res.status(200).json(appointments);
    } catch (err) {
        next(err);
    }
});

// GET /api/appointments/:id
router.get("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid appointment ID" });
        }

        const appointment = await Appointment.findById(req.params.id)
            .populate("providerId", "displayName service location timezone slotMinutes userId")
            .populate("customerId", "name email");

        if (!appointment) {
            return res.status(404).json({ message: "Appointment not found" });
        }

        const isCustomer = appointment.customerId?._id?.toString() === req.user.id;
        const isProvider = appointment.providerId?.userId?.toString() === req.user.id;

        if (!isCustomer && !isProvider) {
            return res.status(403).json({ message: "Not allowed to view this appointment" });
        }

        res.status(200).json(appointment);
    } catch (err) {
        next(err);
    }
});

// POST /api/appointments -> Book an appointment (server calculates end time & enforces unique index)
router.post("/", async (req, res, next) => {
    try {
        const { providerId, start, notes } = req.body;

        if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
            return res.status(400).json({ message: "Valid providerId is required" });
        }
        if (!start) {
            return res.status(400).json({ message: "Appointment start time is required" });
        }

        const provider = await Provider.findById(providerId);
        if (!provider || !provider.active) {
            return res.status(404).json({ message: "Active provider not found" });
        }

        const slotCheck = validateSlotAgainstProvider(provider, start);
        if (slotCheck.error) {
            return res.status(400).json({ message: slotCheck.error });
        }

        const appointment = await Appointment.create({
            providerId: provider._id,
            customerId: req.user.id,
            start: slotCheck.start,
            end: slotCheck.end,
            status: "Booked",
            notes: notes ? String(notes).trim() : "",
            reminderSent: false
        });

        const customer = await User.findById(req.user.id).select("name email");
        const when = formatInZone(appointment.start, provider.timezone);

        const emailStatus = customer?.email
            ? await sendAppointmentEmail({
                to: customer.email,
                subject: `Appointment Confirmed: ${provider.displayName}`,
                text: `Hello ${customer.name},\n\nYour ${provider.service} appointment with ${provider.displayName} is confirmed for ${when} (${provider.timezone}).\n\nBooking Reference: ${appointment._id}`
            })
            : { sent: false, configured: false, reason: "Customer email not available" };

        const populated = await Appointment.findById(appointment._id)
            .populate("providerId", "displayName service location timezone slotMinutes");

        res.status(201).json({
            appointment: populated,
            emailStatus
        });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({
                message: "This time slot has just been booked. Please select another slot."
            });
        }
        next(err);
    }
});

// PATCH /api/appointments/:id -> Controlled cancel, reschedule, or complete
router.patch("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid appointment ID" });
        }

        const { action, start } = req.body;
        if (!["cancel", "reschedule", "complete"].includes(action)) {
            return res.status(400).json({ message: "Action must be cancel, reschedule, or complete" });
        }

        const appointment = await Appointment.findById(req.params.id)
            .populate("providerId")
            .populate("customerId", "name email");

        if (!appointment) {
            return res.status(404).json({ message: "Appointment not found" });
        }

        const isCustomer = appointment.customerId?._id?.toString() === req.user.id;
        const isProvider = appointment.providerId?.userId?.toString() === req.user.id;

        if (!isCustomer && !isProvider) {
            return res.status(403).json({ message: "Not allowed to modify this appointment" });
        }

        if (action === "cancel") {
            if (appointment.status !== "Booked") {
                return res.status(400).json({ message: "Only active booked appointments can be cancelled" });
            }

            appointment.status = "Cancelled";
            await appointment.save();

            const tz = appointment.providerId?.timezone || "Asia/Kolkata";
            const emailStatus = appointment.customerId?.email
                ? await sendAppointmentEmail({
                    to: appointment.customerId.email,
                    subject: `Appointment Cancelled: ${appointment.providerId?.displayName || "Provider"}`,
                    text: `Your appointment on ${formatInZone(appointment.start, tz)} (${tz}) has been cancelled.`
                })
                : { sent: false, configured: false };

            return res.status(200).json({ appointment, emailStatus });
        }

        if (action === "complete") {
            if (!isProvider) {
                return res.status(403).json({ message: "Only the service provider can mark an appointment as completed" });
            }
            if (appointment.status !== "Booked") {
                return res.status(400).json({ message: "Only active booked appointments can be completed" });
            }
            if (new Date(appointment.end).getTime() > Date.now()) {
                return res.status(400).json({ message: "Cannot mark appointment completed before its scheduled end time" });
            }

            appointment.status = "Completed";
            await appointment.save();
            return res.status(200).json({ appointment });
        }

        // action === "reschedule"
        if (!isCustomer) {
            return res.status(403).json({ message: "Only the customer can reschedule this appointment" });
        }
        if (appointment.status !== "Booked") {
            return res.status(400).json({ message: "Only active booked appointments can be rescheduled" });
        }
        if (!start) {
            return res.status(400).json({ message: "New start time is required for rescheduling" });
        }

        const provider = appointment.providerId;
        if (!provider || !provider.active) {
            return res.status(404).json({ message: "Active provider not found" });
        }

        const slotCheck = validateSlotAgainstProvider(provider, start);
        if (slotCheck.error) {
            return res.status(400).json({ message: slotCheck.error });
        }

        // Atomic update on the existing document; unique index prevents double booking
        const updated = await Appointment.findOneAndUpdate(
            { _id: appointment._id, status: "Booked" },
            {
                $set: {
                    start: slotCheck.start,
                    end: slotCheck.end,
                    reminderSent: false,
                    reminderClaimedAt: null
                }
            },
            { new: true }
        ).populate("providerId", "displayName service location timezone slotMinutes");

        const emailStatus = appointment.customerId?.email
            ? await sendAppointmentEmail({
                to: appointment.customerId.email,
                subject: `Appointment Rescheduled: ${provider.displayName}`,
                text: `Your appointment with ${provider.displayName} has been rescheduled to ${formatInZone(updated.start, provider.timezone)} (${provider.timezone}).`
            })
            : { sent: false, configured: false };

        res.status(200).json({ appointment: updated, emailStatus });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({
                message: "This time slot has just been booked. Please select another slot."
            });
        }
        next(err);
    }
});

module.exports = router;
