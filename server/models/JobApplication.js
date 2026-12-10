const mongoose = require("mongoose");

const ALLOWED_STATUSES = ["Applied", "Interview", "Selected", "Rejected"];

const jobApplicationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        company: {
            type: String,
            required: [true, "Company name is required"],
            trim: true,
            minlength: [2, "Company name must be at least 2 characters"]
        },
        role: {
            type: String,
            required: [true, "Job role is required"],
            trim: true,
            minlength: [2, "Job role must be at least 2 characters"]
        },
        date: {
            type: Date,
            required: [true, "Application date is required"]
        },
        status: {
            type: String,
            enum: {
                values: ALLOWED_STATUSES,
                message: "Status must be Applied, Interview, Selected, or Rejected"
            },
            default: "Applied"
        }
    },
    { timestamps: true }
);

jobApplicationSchema.statics.ALLOWED_STATUSES = ALLOWED_STATUSES;

module.exports = mongoose.model("JobApplication", jobApplicationSchema);
