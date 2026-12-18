const express = require("express");
const mongoose = require("mongoose");
const { nanoid } = require("nanoid");
const rateLimit = require("express-rate-limit");
const QRCode = require("qrcode");
const Link = require("../models/Link");
const Click = require("../models/Click");
const auth = require("../middleware/auth");

const router = express.Router();

const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;
const RESERVED_CODES = new Set([
    "api", "uploads", "socket.io", "login", "register", "dashboard",
    "blog", "shop", "cart", "checkout", "orders", "admin", "expenses",
    "notes", "contacts", "profile", "students", "chat", "library",
    "feedback", "events", "quiz", "jobs", "recipes", "appointments",
    "shortener", "s"
]);

const createLinkLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many short links created. Please try again later." }
});

const isValidHttpUrl = (raw) => {
    try {
        const parsed = new URL(String(raw || "").trim());
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const detectDevice = (userAgent) => {
    const ua = String(userAgent || "").toLowerCase();
    if (!ua) return "Unknown";
    if (/ipad|tablet/.test(ua)) return "Tablet";
    if (/mobile|iphone|android/.test(ua)) return "Mobile";
    return "Desktop";
};

const getBaseOrigin = (req) => {
    const forwardedProto = req.headers["x-forwarded-proto"];
    const forwardedHost = req.headers["x-forwarded-host"];
    const proto = forwardedProto ? String(forwardedProto).split(",")[0].trim() : req.protocol;
    const host = forwardedHost ? String(forwardedHost).split(",")[0].trim() : req.get("host");
    return `${proto}://${host}`;
};

// POST /api/links -> Create short link (authenticated + rate limited)
router.post("/", auth, createLinkLimiter, async (req, res, next) => {
    try {
        const originalUrl = String(req.body.originalUrl || "").trim();
        const customAlias = req.body.alias ? String(req.body.alias).trim() : "";
        const expiresAtRaw = req.body.expiresAt;

        if (!isValidHttpUrl(originalUrl)) {
            return res.status(400).json({ message: "Valid HTTP or HTTPS URL is required" });
        }

        let code = "";
        if (customAlias) {
            if (!ALIAS_REGEX.test(customAlias)) {
                return res.status(400).json({
                    message: "Custom alias must be 3-30 characters (letters, numbers, - or _)"
                });
            }
            if (RESERVED_CODES.has(customAlias.toLowerCase())) {
                return res.status(400).json({ message: "This alias is reserved" });
            }
            const existing = await Link.findOne({ code: customAlias });
            if (existing) {
                return res.status(409).json({ message: "This custom alias is already in use" });
            }
            code = customAlias;
        } else {
            code = nanoid(7);
        }

        let expiresAt = null;
        if (expiresAtRaw) {
            const parsedDate = new Date(expiresAtRaw);
            if (Number.isNaN(parsedDate.getTime())) {
                return res.status(400).json({ message: "Invalid expiry date" });
            }
            if (parsedDate.getTime() <= Date.now()) {
                return res.status(400).json({ message: "Expiry date must be in the future" });
            }
            expiresAt = parsedDate;
        }

        const link = await Link.create({
            userId: req.user.id,
            code,
            originalUrl,
            expiresAt
        });

        const shortUrl = `${getBaseOrigin(req)}/s/${link.code}`;
        const qrCode = await QRCode.toDataURL(shortUrl);

        res.status(201).json({
            ...link.toObject(),
            clickCount: 0,
            qrCode
        });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "This custom alias is already in use" });
        }
        next(err);
    }
});

// GET /api/links -> List authenticated user's links with click counts and QR codes
router.get("/", auth, async (req, res, next) => {
    try {
        const links = await Link.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
        const linkIds = links.map(l => l._id);

        const clickCounts = await Click.aggregate([
            { $match: { linkId: { $in: linkIds } } },
            { $group: { _id: "$linkId", count: { $sum: 1 } } }
        ]);

        const countMap = new Map(clickCounts.map(c => [String(c._id), c.count]));
        const origin = getBaseOrigin(req);

        const enriched = await Promise.all(
            links.map(async (link) => {
                const shortUrl = `${origin}/s/${link.code}`;
                const qrCode = await QRCode.toDataURL(shortUrl);
                return {
                    ...link,
                    clickCount: countMap.get(String(link._id)) || 0,
                    qrCode
                };
            })
        );

        res.status(200).json(enriched);
    } catch (err) {
        next(err);
    }
});

// GET /api/links/:id/stats -> Daily click analytics, device & referrer breakdown
router.get("/:id/stats", auth, async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid link ID" });
        }

        const link = await Link.findById(req.params.id).lean();
        if (!link) {
            return res.status(404).json({ message: "Link not found" });
        }

        if (link.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to view stats for this link" });
        }

        const linkObjectId = new mongoose.Types.ObjectId(link._id);

        const [dailyStats, deviceStats, referrerStats, totalClicks] = await Promise.all([
            Click.aggregate([
                { $match: { linkId: linkObjectId } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$time" } },
                        clicks: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]),
            Click.aggregate([
                { $match: { linkId: linkObjectId } },
                { $group: { _id: "$device", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            Click.aggregate([
                { $match: { linkId: linkObjectId } },
                { $group: { _id: "$referrer", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 5 }
            ]),
            Click.countDocuments({ linkId: linkObjectId })
        ]);

        const shortUrl = `${getBaseOrigin(req)}/s/${link.code}`;
        const qrCode = await QRCode.toDataURL(shortUrl);

        res.status(200).json({
            link: { ...link, qrCode },
            totalClicks,
            daily: dailyStats.map(d => ({ date: d._id, clicks: d.clicks })),
            devices: deviceStats.map(d => ({ device: d._id, count: d.count })),
            referrers: referrerStats.map(r => ({ referrer: r._id, count: r.count }))
        });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/links/:id -> Delete owned link and its click records
router.delete("/:id", auth, async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid link ID" });
        }

        const link = await Link.findById(req.params.id);
        if (!link) {
            return res.status(404).json({ message: "Link not found" });
        }
        if (link.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this link" });
        }

        await Promise.all([
            Click.deleteMany({ linkId: link._id }),
            link.deleteOne()
        ]);

        res.status(200).json({ message: "Link deleted successfully" });
    } catch (err) {
        next(err);
    }
});

// Public redirect handler for GET /s/:code and GET /:code
const handleRedirect = async (req, res, next) => {
    try {
        const code = String(req.params.code || "").trim();
        if (!code || RESERVED_CODES.has(code.toLowerCase())) {
            return next();
        }

        const link = await Link.findOne({ code });
        if (!link) {
            return res.status(404).json({ message: "Short link not found" });
        }

        if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) {
            return res.status(410).json({ message: "This short link has expired" });
        }

        const referrer = req.get("referer") || "Direct";
        const device = detectDevice(req.get("user-agent"));

        await Click.create({
            linkId: link._id,
            time: new Date(),
            referrer,
            device
        });

        return res.redirect(302, link.originalUrl);
    } catch (err) {
        next(err);
    }
};

module.exports = {
    router,
    handleRedirect
};
