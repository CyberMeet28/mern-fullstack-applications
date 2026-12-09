const express = require("express");
const Contact = require("../models/Contact");
const auth = require("../middleware/auth");

const router = express.Router();

const createHttpError = (statusCode, message) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

router.use(auth);

// GET /api/contacts -> List logged-in user's contacts
router.get("/", async (req, res, next) => {
    try {
        const search = String(req.query.search || "").trim();
        const filter = { user: req.user.id };

        if (search) {
            const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { name: { $regex: safeSearch, $options: "i" } },
                { email: { $regex: safeSearch, $options: "i" } },
                { phone: { $regex: safeSearch, $options: "i" } }
            ];
        }

        const contacts = await Contact.find(filter).sort({ createdAt: -1 });
        res.status(200).json(contacts);
    } catch (err) {
        next(err);
    }
});

// POST /api/contacts -> Create contact (relies on Mongoose validators + centralized errorHandler)
router.post("/", async (req, res, next) => {
    try {
        const { name, email, phone } = req.body;

        const contact = await Contact.create({
            user: req.user.id,
            name,
            email,
            phone
        });

        res.status(201).json(contact);
    } catch (err) {
        next(err);
    }
});

// PUT /api/contacts/:id -> Update own contact
router.put("/:id", async (req, res, next) => {
    try {
        const contact = await Contact.findById(req.params.id);

        if (!contact) {
            return next(createHttpError(404, "Contact not found"));
        }

        if (contact.user.toString() !== req.user.id) {
            return next(createHttpError(403, "Not allowed to edit this contact"));
        }

        if (req.body.name !== undefined) contact.name = req.body.name;
        if (req.body.email !== undefined) contact.email = req.body.email;
        if (req.body.phone !== undefined) contact.phone = req.body.phone;

        await contact.save();
        res.status(200).json(contact);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/contacts/:id -> Delete own contact
router.delete("/:id", async (req, res, next) => {
    try {
        const contact = await Contact.findById(req.params.id);

        if (!contact) {
            return next(createHttpError(404, "Contact not found"));
        }

        if (contact.user.toString() !== req.user.id) {
            return next(createHttpError(403, "Not allowed to delete this contact"));
        }

        await contact.deleteOne();
        res.status(200).json({ message: "Contact deleted successfully" });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
