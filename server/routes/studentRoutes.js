const express = require("express");
const Student = require("../models/Student");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");

const router = express.Router();

const ALLOWED_SORT_FIELDS = new Set(["name", "rollNumber", "course", "marks", "createdAt"]);

// GET /api/students -> Authorized users can search, sort, and paginate (10 per page)
router.get("/", auth, async (req, res, next) => {
    try {
        const search = String(req.query.search || "").trim();
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));

        const requestedSort = String(req.query.sortBy || "createdAt");
        const sortBy = ALLOWED_SORT_FIELDS.has(requestedSort) ? requestedSort : "createdAt";
        const sortOrder = req.query.order === "asc" ? 1 : -1;

        const filter = {};
        if (search) {
            const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { name: { $regex: safeSearch, $options: "i" } },
                { rollNumber: { $regex: safeSearch, $options: "i" } },
                { course: { $regex: safeSearch, $options: "i" } }
            ];
        }

        const [students, total] = await Promise.all([
            Student.find(filter)
                .sort({ [sortBy]: sortOrder, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Student.countDocuments(filter)
        ]);

        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.status(200).json({
            students,
            total,
            page,
            limit,
            totalPages
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/students -> Admin only: Add a new student
router.post("/", auth, admin, async (req, res, next) => {
    try {
        const name = String(req.body.name || "").trim();
        const rollNumber = String(req.body.rollNumber || "").trim().toUpperCase();
        const course = String(req.body.course || "").trim();
        const marks = req.body.marks;

        if (!name || !rollNumber || !course || marks === undefined || marks === "") {
            return res.status(400).json({
                message: "Name, roll number, course, and marks are required"
            });
        }

        const parsedMarks = Number(marks);
        if (typeof marks === "boolean" || Number.isNaN(parsedMarks) || parsedMarks < 0 || parsedMarks > 100) {
            return res.status(400).json({
                message: "Marks must be a number between 0 and 100"
            });
        }

        const existing = await Student.findOne({ rollNumber });
        if (existing) {
            return res.status(409).json({
                message: `Roll number ${rollNumber} already exists`
            });
        }

        const student = await Student.create({
            name,
            rollNumber,
            course,
            marks: parsedMarks
        });

        res.status(201).json(student);
    } catch (err) {
        next(err);
    }
});

// PUT /api/students/:id -> Admin only: Update student record
router.put("/:id", auth, admin, async (req, res, next) => {
    try {
        const student = await Student.findById(req.params.id);
        if (!student) {
            return res.status(404).json({ message: "Student not found" });
        }

        const { name, rollNumber, course, marks } = req.body;

        if (name !== undefined) {
            const trimmedName = String(name).trim();
            if (trimmedName.length < 2) {
                return res.status(400).json({ message: "Student name must be at least 2 characters" });
            }
            student.name = trimmedName;
        }

        if (rollNumber !== undefined) {
            const normalizedRoll = String(rollNumber).trim().toUpperCase();
            if (!normalizedRoll) {
                return res.status(400).json({ message: "Roll number cannot be empty" });
            }
            const duplicate = await Student.findOne({
                rollNumber: normalizedRoll,
                _id: { $ne: student._id }
            });
            if (duplicate) {
                return res.status(409).json({ message: `Roll number ${normalizedRoll} already exists` });
            }
            student.rollNumber = normalizedRoll;
        }

        if (course !== undefined) {
            const trimmedCourse = String(course).trim();
            if (!trimmedCourse) {
                return res.status(400).json({ message: "Course name cannot be empty" });
            }
            student.course = trimmedCourse;
        }

        if (marks !== undefined) {
            const parsedMarks = Number(marks);
            if (typeof marks === "boolean" || Number.isNaN(parsedMarks) || parsedMarks < 0 || parsedMarks > 100) {
                return res.status(400).json({ message: "Marks must be a number between 0 and 100" });
            }
            student.marks = parsedMarks;
        }

        await student.save();
        res.status(200).json(student);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/students/:id -> Admin only: Remove student record
router.delete("/:id", auth, admin, async (req, res, next) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.id);
        if (!student) {
            return res.status(404).json({ message: "Student not found" });
        }
        res.status(200).json({ message: "Student deleted successfully" });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
