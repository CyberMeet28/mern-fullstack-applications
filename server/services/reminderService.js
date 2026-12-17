const nodemailer = require("nodemailer");
const cron = require("node-cron");
const Appointment = require("../models/Appointment");

const isSmtpConfigured = () => {
    return Boolean(
        process.env.SMTP_HOST &&
        process.env.SMTP_PORT &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS
    );
};

let transporter = null;
const getTransporter = () => {
    if (!isSmtpConfigured()) return null;
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: Number(process.env.SMTP_PORT) === 465,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
    }
    return transporter;
};

const formatInZone = (date, timeZone) => {
    try {
        return new Intl.DateTimeFormat("en-IN", {
            timeZone,
            dateStyle: "medium",
            timeStyle: "short"
        }).format(new Date(date));
    } catch {
        return new Date(date).toUTCString();
    }
};

const sendAppointmentEmail = async ({ to, subject, text }) => {
    if (!isSmtpConfigured()) {
        return {
            sent: false,
            configured: false,
            reason: "SMTP credentials are not configured in server/.env"
        };
    }

    try {
        const mailer = getTransporter();
        await mailer.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to,
            subject,
            text
        });
        return { sent: true, configured: true };
    } catch (err) {
        return {
            sent: false,
            configured: true,
            reason: err.message || "Failed to send email"
        };
    }
};

let isJobRunning = false;

const processAppointmentReminders = async () => {
    if (isJobRunning) return;
    isJobRunning = true;

    try {
        if (!isSmtpConfigured()) return;

        const reminderHours = Math.max(1, Number(process.env.APPOINTMENT_REMINDER_HOURS) || 24);
        const now = new Date();
        const windowEnd = new Date(now.getTime() + reminderHours * 60 * 60 * 1000);
        const claimExpiry = new Date(now.getTime() - 10 * 60 * 1000);

        while (true) {
            // Atomic claim prevents duplicate reminders across multiple server processes
            const claimed = await Appointment.findOneAndUpdate(
                {
                    status: "Booked",
                    reminderSent: false,
                    start: { $gt: now, $lte: windowEnd },
                    $or: [{ reminderClaimedAt: null }, { reminderClaimedAt: { $lt: claimExpiry } }]
                },
                { $set: { reminderClaimedAt: now } },
                { new: true }
            )
                .populate("providerId", "displayName service timezone")
                .populate("customerId", "name email");

            if (!claimed) break;

            const customerEmail = claimed.customerId?.email;
            if (!customerEmail) {
                await Appointment.updateOne({ _id: claimed._id }, { $set: { reminderClaimedAt: null } });
                continue;
            }

            const tz = claimed.providerId?.timezone || "Asia/Kolkata";
            const when = formatInZone(claimed.start, tz);

            const emailRes = await sendAppointmentEmail({
                to: customerEmail,
                subject: `Appointment Reminder: ${claimed.providerId?.displayName || "Provider"}`,
                text: `Hello ${claimed.customerId?.name || "Customer"},\n\nThis is a reminder for your upcoming ${claimed.providerId?.service || "appointment"} with ${claimed.providerId?.displayName || "your provider"} on ${when} (${tz}).\n\nThank you.`
            });

            if (emailRes.sent) {
                await Appointment.updateOne(
                    { _id: claimed._id },
                    { $set: { reminderSent: true, reminderClaimedAt: null } }
                );
            } else {
                await Appointment.updateOne(
                    { _id: claimed._id },
                    { $set: { reminderClaimedAt: null } }
                );
            }
        }
    } catch (err) {
        console.error("Reminder scheduler error:", err.message);
    } finally {
        isJobRunning = false;
    }
};

const startReminderScheduler = () => {
    // Run every 5 minutes
    cron.schedule("*/5 * * * *", () => {
        processAppointmentReminders();
    });
};

module.exports = {
    isSmtpConfigured,
    sendAppointmentEmail,
    formatInZone,
    processAppointmentReminders,
    startReminderScheduler
};
