const mongoose = require("mongoose");
require("dotenv").config();

const Event = require("./models/Event");

const SAMPLE_EVENTS = [
    {
        title: "MERN Architecture & API Workshop",
        description: "Hands-on walkthrough of Express middleware, Mongoose schemas, aggregation pipelines, and JWT security.",
        date: new Date("2026-12-20T10:30:00Z"),
        location: "Auditorium A, Tech Campus",
        totalSeats: 25,
        availableSeats: 25
    },
    {
        title: "Real-Time WebSockets with Socket.IO",
        description: "Build low-latency chat rooms, manage socket lifecycles cleanly in React, and prevent duplicate broadcasts.",
        date: new Date("2026-12-24T14:00:00Z"),
        location: "Lab 204, Innovation Block",
        totalSeats: 12,
        availableSeats: 12
    },
    {
        title: "MongoDB Indexing & Concurrency Clinic",
        description: "Small-group session covering compound indexes, atomic updates, and race-condition prevention.",
        date: new Date("2026-12-28T11:00:00Z"),
        location: "Seminar Room 3",
        totalSeats: 2,
        availableSeats: 2
    }
];

const seedEvents = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        let inserted = 0;
        for (const item of SAMPLE_EVENTS) {
            const exists = await Event.findOne({ title: item.title });
            if (!exists) {
                await Event.create(item);
                inserted += 1;
            }
        }

        console.log(`Event seed complete. Inserted ${inserted} new event(s).`);
    } catch (err) {
        console.error("Failed to seed events:", err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedEvents();
