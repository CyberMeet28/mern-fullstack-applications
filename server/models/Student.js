const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Student name is required"],
            trim: true,
            minlength: [2, "Student name must be at least 2 characters"]
        },
        rollNumber: {
            type: String,
            required: [true, "Roll number is required"],
            trim: true,
            uppercase: true,
            unique: true
        },
        course: {
            type: String,
            required: [true, "Course name is required"],
            trim: true
        },
        marks: {
            type: Number,
            required: [true, "Marks are required"],
            min: [0, "Marks cannot be less than 0"],
            max: [100, "Marks cannot exceed 100"]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Student", studentSchema);
