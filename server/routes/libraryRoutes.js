const express = require("express");
const mongoose = require("mongoose");
const Book = require("../models/Book");
const Student = require("../models/Student");
const BorrowRecord = require("../models/BorrowRecord");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth);

// GET /api/library/books -> List all books with current active borrowers populated
router.get("/books", async (req, res, next) => {
    try {
        const books = await Book.find().sort({ createdAt: -1 }).lean();

        const activeBorrows = await BorrowRecord.find({ status: "issued" })
            .populate("student", "name rollNumber course")
            .sort({ issuedAt: -1 })
            .lean();

        const borrowersByBook = new Map();
        for (const rec of activeBorrows) {
            const key = String(rec.book);
            if (!borrowersByBook.has(key)) {
                borrowersByBook.set(key, []);
            }
            borrowersByBook.get(key).push({
                borrowId: rec._id,
                student: rec.student,
                issuedAt: rec.issuedAt
            });
        }

        const enriched = books.map(book => ({
            ...book,
            activeBorrowers: borrowersByBook.get(String(book._id)) || []
        }));

        res.status(200).json(enriched);
    } catch (err) {
        next(err);
    }
});

// POST /api/library/books -> Add a new book with copy count
router.post("/books", async (req, res, next) => {
    try {
        const title = String(req.body.title || "").trim();
        const author = String(req.body.author || "").trim();
        const isbn = String(req.body.isbn || "").trim();
        const copies = Number(req.body.copies ?? req.body.availableCopies ?? req.body.totalCopies);

        if (!title || title.length < 2) {
            return res.status(400).json({ message: "Book title must be at least 2 characters" });
        }
        if (!author) {
            return res.status(400).json({ message: "Author name is required" });
        }
        if (
            typeof req.body.copies === "boolean" ||
            !Number.isInteger(copies) ||
            copies < 1
        ) {
            return res.status(400).json({ message: "Available copies must be an integer of at least 1" });
        }

        const book = await Book.create({
            title,
            author,
            isbn,
            totalCopies: copies,
            availableCopies: copies
        });

        res.status(201).json({ ...book.toObject(), activeBorrowers: [] });
    } catch (err) {
        next(err);
    }
});

// GET /api/library/borrows -> List borrowing history with populated book and student
router.get("/borrows", async (req, res, next) => {
    try {
        const records = await BorrowRecord.find()
            .populate("book", "title author availableCopies totalCopies")
            .populate("student", "name rollNumber course")
            .sort({ createdAt: -1 });

        res.status(200).json(records);
    } catch (err) {
        next(err);
    }
});

// POST /api/library/issue -> Atomically issue a book to a student (prevents negative copies)
router.post("/issue", async (req, res, next) => {
    try {
        const { bookId, studentId } = req.body;

        if (!mongoose.Types.ObjectId.isValid(bookId)) {
            return res.status(400).json({ message: "Valid book selection is required" });
        }
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ message: "Valid student selection is required" });
        }

        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: "Selected student not found" });
        }

        const bookExists = await Book.findById(bookId);
        if (!bookExists) {
            return res.status(404).json({ message: "Selected book not found" });
        }

        // Atomic decrement only when availableCopies > 0
        const updatedBook = await Book.findOneAndUpdate(
            { _id: bookId, availableCopies: { $gt: 0 } },
            { $inc: { availableCopies: -1 } },
            { new: true }
        );

        if (!updatedBook) {
            return res.status(409).json({
                message: `No copies available for "${bookExists.title}"`
            });
        }

        try {
            const record = await BorrowRecord.create({
                book: updatedBook._id,
                student: student._id,
                issuedBy: req.user.id,
                status: "issued",
                issuedAt: new Date()
            });

            const populated = await BorrowRecord.findById(record._id)
                .populate("book", "title author availableCopies totalCopies")
                .populate("student", "name rollNumber course");

            return res.status(201).json(populated);
        } catch (createErr) {
            // Rollback stock decrement if BorrowRecord creation fails
            await Book.findByIdAndUpdate(updatedBook._id, { $inc: { availableCopies: 1 } });
            throw createErr;
        }
    } catch (err) {
        next(err);
    }
});

// POST /api/library/return/:borrowId -> Atomically mark issued borrow record as returned (prevents double return)
router.post("/return/:borrowId", async (req, res, next) => {
    try {
        const { borrowId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(borrowId)) {
            return res.status(400).json({ message: "Invalid borrow record ID" });
        }

        const updatedBorrow = await BorrowRecord.findOneAndUpdate(
            { _id: borrowId, status: "issued" },
            { $set: { status: "returned", returnedAt: new Date() } },
            { new: true }
        );

        if (!updatedBorrow) {
            const existing = await BorrowRecord.findById(borrowId);
            if (!existing) {
                return res.status(404).json({ message: "Borrow record not found" });
            }
            return res.status(409).json({
                message: "This borrowing record has already been returned"
            });
        }

        await Book.findByIdAndUpdate(updatedBorrow.book, {
            $inc: { availableCopies: 1 }
        });

        const populated = await BorrowRecord.findById(updatedBorrow._id)
            .populate("book", "title author availableCopies totalCopies")
            .populate("student", "name rollNumber course");

        res.status(200).json(populated);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
