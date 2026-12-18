const mongoose = require("mongoose");

const portalApplicationSchema = new mongoose.Schema(
    {
        jobId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PortalJob",
            required: true
        },
        candidateId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        resumePublicId: {
            type: String,
            default: ""
        },
        coverNote: {
            type: String,
            default: "",
            trim: true,
            maxlength: 600
        },
        status: {
            type: String,
            enum: ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"],
            default: "Applied"
        }
    },
    { timestamps: true }
);

// Prevent duplicate applications from the same candidate to the same job
portalApplicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.model("PortalApplication", portalApplicationSchema);
