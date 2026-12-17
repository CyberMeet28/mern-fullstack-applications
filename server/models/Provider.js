const mongoose = require("mongoose");

const breakSchema = new mongoose.Schema(
    {
        startTime: { type: String, required: true },
        endTime: { type: String, required: true }
    },
    { _id: false }
);

const dayScheduleSchema = new mongoose.Schema(
    {
        dayOfWeek: { type: Number, required: true, min: 0, max: 6 }, // 0 = Sun ... 6 = Sat
        isWorking: { type: Boolean, default: true },
        openTime: { type: String, default: "09:00" },
        closeTime: { type: String, default: "17:00" },
        breaks: { type: [breakSchema], default: [] }
    },
    { _id: false }
);

const providerSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        displayName: {
            type: String,
            required: [true, "Display name is required"],
            trim: true,
            minlength: [2, "Display name must be at least 2 characters"]
        },
        service: {
            type: String,
            required: [true, "Service name or category is required"],
            trim: true
        },
        description: {
            type: String,
            default: "",
            trim: true,
            maxlength: [600, "Description cannot exceed 600 characters"]
        },
        location: {
            type: String,
            default: "",
            trim: true
        },
        slotMinutes: {
            type: Number,
            required: true,
            default: 30,
            min: [5, "Slot duration must be at least 5 minutes"],
            max: [240, "Slot duration cannot exceed 240 minutes"]
        },
        timezone: {
            type: String,
            required: true,
            default: "Asia/Kolkata"
        },
        workingHours: {
            type: [dayScheduleSchema],
            default: () => [
                { dayOfWeek: 0, isWorking: false, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 1, isWorking: true, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 2, isWorking: true, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 3, isWorking: true, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 4, isWorking: true, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 5, isWorking: true, openTime: "09:00", closeTime: "17:00", breaks: [] },
                { dayOfWeek: 6, isWorking: false, openTime: "09:00", closeTime: "17:00", breaks: [] }
            ]
        },
        active: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Provider", providerSchema);
