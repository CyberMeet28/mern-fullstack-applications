const express = require("express");
const mongoose = require("mongoose");
const PortalJob = require("../models/PortalJob");
const PortalApplication = require("../models/PortalApplication");
const User = require("../models/User");
const auth = require("../middleware/auth");
const resumeUpload = require("../middleware/resumeUpload");
const {
    uploadPrivateResumeToCloudinary,
    deleteFromCloudinary,
    getSignedPrivateUrl
} = require("../config/cloudinary");
const { sendAppointmentEmail } = require("../services/reminderService");

const router = express.Router();

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseSkills = (raw) => {
    if (Array.isArray(raw)) {
        return raw.map(s => String(s || "").trim()).filter(Boolean);
    }
    return String(raw || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
};

router.use(auth);

// PATCH /api/portal/role -> Switch module-specific portalRole (candidate | recruiter)
router.patch("/role", async (req, res, next) => {
    try {
        const { portalRole } = req.body;
        if (!["candidate", "recruiter"].includes(portalRole)) {
            return res.status(400).json({ message: "portalRole must be candidate or recruiter" });
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            { portalRole },
            { new: true }
        ).select("-password");

        res.status(200).json({ portalRole: user.portalRole });
    } catch (err) {
        next(err);
    }
});

// POST /api/portal/resume -> Upload private resume to Cloudinary
router.post("/resume", resumeUpload.single("resume"), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "Please select a PDF, DOC or DOCX file" });
        }

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: "User not found" });

        const oldPublicId = user.resumePublicId;
        const uploaded = await uploadPrivateResumeToCloudinary(req.file.buffer, req.file.originalname);

        user.resumePublicId = uploaded.publicId;
        user.resumeUrl = uploaded.url;
        await user.save();

        if (oldPublicId && oldPublicId !== uploaded.publicId) {
            deleteFromCloudinary(oldPublicId, "raw").catch(() => {});
        }

        res.status(200).json({
            message: "Resume uploaded securely",
            hasResume: true
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/portal/jobs?skill=&location=&search=
router.get("/jobs", async (req, res, next) => {
    try {
        const skill = String(req.query.skill || "").trim();
        const location = String(req.query.location || "").trim();
        const search = String(req.query.search || "").trim();

        const filter = {};
        if (skill) {
            filter.skills = { $regex: escapeRegex(skill), $options: "i" };
        }
        if (location) {
            filter.location = { $regex: escapeRegex(location), $options: "i" };
        }
        if (search) {
            const regex = { $regex: escapeRegex(search), $options: "i" };
            filter.$or = [{ title: regex }, { company: regex }];
        }

        const jobs = await PortalJob.find(filter)
            .populate("recruiterId", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json(jobs);
    } catch (err) {
        next(err);
    }
});

// GET /api/portal/jobs/mine -> Static route before /:id
router.get("/jobs/mine", async (req, res, next) => {
    try {
        const jobs = await PortalJob.find({ recruiterId: req.user.id }).sort({ createdAt: -1 });
        res.status(200).json(jobs);
    } catch (err) {
        next(err);
    }
});

// GET /api/portal/jobs/:id
router.get("/jobs/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid job ID" });
        }

        const job = await PortalJob.findById(req.params.id).populate("recruiterId", "name email");
        if (!job) return res.status(404).json({ message: "Job not found" });

        res.status(200).json(job);
    } catch (err) {
        next(err);
    }
});

// POST /api/portal/jobs -> Recruiter creates a job listing
router.post("/jobs", async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select("portalRole");
        if (!user || user.portalRole !== "recruiter") {
            return res.status(403).json({ message: "Only recruiters can publish jobs" });
        }

        const title = String(req.body.title || "").trim();
        const company = String(req.body.company || "").trim();
        const location = String(req.body.location || "").trim();
        const skills = parseSkills(req.body.skills);
        const salary = String(req.body.salary || "").trim();
        const description = String(req.body.description || "").trim();

        if (!title || !company || !location || skills.length === 0) {
            return res.status(400).json({
                message: "Title, company, location and at least one skill are required"
            });
        }

        const job = await PortalJob.create({
            recruiterId: req.user.id,
            title,
            company,
            location,
            skills,
            salary,
            description,
            open: true
        });

        res.status(201).json(job);
    } catch (err) {
        next(err);
    }
});

// PUT /api/portal/jobs/:id -> Recruiter edits owned job or toggles open/closed
router.put("/jobs/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid job ID" });
        }

        const job = await PortalJob.findById(req.params.id);
        if (!job) return res.status(404).json({ message: "Job not found" });

        if (job.recruiterId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to edit this job" });
        }

        if (req.body.title !== undefined) job.title = String(req.body.title).trim();
        if (req.body.company !== undefined) job.company = String(req.body.company).trim();
        if (req.body.location !== undefined) job.location = String(req.body.location).trim();
        if (req.body.skills !== undefined) {
            const skills = parseSkills(req.body.skills);
            if (skills.length === 0) {
                return res.status(400).json({ message: "At least one skill is required" });
            }
            job.skills = skills;
        }
        if (req.body.salary !== undefined) job.salary = String(req.body.salary).trim();
        if (req.body.description !== undefined) job.description = String(req.body.description).trim();
        if (req.body.open !== undefined) job.open = Boolean(req.body.open);

        await job.save();
        res.status(200).json(job);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/portal/jobs/:id -> Recruiter deletes owned job and its applications
router.delete("/jobs/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid job ID" });
        }

        const job = await PortalJob.findById(req.params.id);
        if (!job) return res.status(404).json({ message: "Job not found" });

        if (job.recruiterId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to delete this job" });
        }

        await Promise.all([
            PortalApplication.deleteMany({ jobId: job._id }),
            job.deleteOne()
        ]);

        res.status(200).json({ message: "Job deleted successfully" });
    } catch (err) {
        next(err);
    }
});

// POST /api/portal/jobs/:id/apply -> Candidate applies to open job
router.post("/jobs/:id/apply", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid job ID" });
        }

        const candidate = await User.findById(req.user.id).select("portalRole resumePublicId");
        if (!candidate || candidate.portalRole !== "candidate") {
            return res.status(403).json({ message: "Switch to candidate role to apply for jobs" });
        }

        const job = await PortalJob.findById(req.params.id);
        if (!job) return res.status(404).json({ message: "Job not found" });

        if (!job.open) {
            return res.status(400).json({ message: "This job is closed for applications" });
        }

        const application = await PortalApplication.create({
            jobId: job._id,
            candidateId: req.user.id,
            resumePublicId: candidate.resumePublicId || "",
            coverNote: String(req.body.coverNote || "").trim()
        });

        res.status(201).json(application);
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(409).json({ message: "You have already applied to this job" });
        }
        next(err);
    }
});

// GET /api/portal/applications/mine -> Candidate's submitted applications
router.get("/applications/mine", async (req, res, next) => {
    try {
        const applications = await PortalApplication.find({ candidateId: req.user.id })
            .populate("jobId", "title company location salary open")
            .sort({ createdAt: -1 });

        res.status(200).json(applications);
    } catch (err) {
        next(err);
    }
});

// GET /api/portal/jobs/:id/applications -> Recruiter owner views candidates for their job
router.get("/jobs/:id/applications", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid job ID" });
        }

        const job = await PortalJob.findById(req.params.id);
        if (!job) return res.status(404).json({ message: "Job not found" });

        if (job.recruiterId.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to view applicants for this job" });
        }

        const applications = await PortalApplication.find({ jobId: job._id })
            .populate("candidateId", "name email resumePublicId")
            .sort({ createdAt: -1 });

        const safeApplications = applications.map(app => {
            const obj = app.toObject();
            const hasResume = Boolean(obj.resumePublicId || obj.candidateId?.resumePublicId);
            delete obj.resumePublicId;
            if (obj.candidateId) delete obj.candidateId.resumePublicId;
            return { ...obj, hasResume };
        });

        res.status(200).json(safeApplications);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/portal/applications/:id/status -> Recruiter updates status & sends email
router.patch("/applications/:id/status", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid application ID" });
        }

        const { status } = req.body;
        if (!["Applied", "Shortlisted", "Interview", "Hired", "Rejected"].includes(status)) {
            return res.status(400).json({ message: "Invalid application status" });
        }

        const application = await PortalApplication.findById(req.params.id)
            .populate("jobId")
            .populate("candidateId", "name email");

        if (!application) return res.status(404).json({ message: "Application not found" });

        if (application.jobId?.recruiterId?.toString() !== req.user.id) {
            return res.status(403).json({ message: "Not allowed to update this application" });
        }

        application.status = status;
        await application.save();

        const emailStatus = application.candidateId?.email
            ? await sendAppointmentEmail({
                to: application.candidateId.email,
                subject: `Application Update: ${application.jobId.title} at ${application.jobId.company}`,
                text: `Hello ${application.candidateId.name},\n\nYour application status for ${application.jobId.title} at ${application.jobId.company} is now: ${status}.`
            })
            : { sent: false, configured: false };

        res.status(200).json({ application, emailStatus });
    } catch (err) {
        next(err);
    }
});

// GET /api/portal/applications/:id/resume -> Authorized signed resume access
router.get("/applications/:id/resume", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid application ID" });
        }

        const application = await PortalApplication.findById(req.params.id)
            .populate("jobId", "recruiterId")
            .populate("candidateId", "resumePublicId");

        if (!application) return res.status(404).json({ message: "Application not found" });

        const isCandidate = application.candidateId?._id?.toString() === req.user.id;
        const isRecruiter = application.jobId?.recruiterId?.toString() === req.user.id;

        if (!isCandidate && !isRecruiter) {
            return res.status(403).json({ message: "Not allowed to access this resume" });
        }

        const publicId = application.resumePublicId || application.candidateId?.resumePublicId;
        if (!publicId) {
            return res.status(404).json({ message: "No resume attached to this application" });
        }

        const signedUrl = getSignedPrivateUrl(publicId);
        if (!signedUrl) {
            return res.status(503).json({ message: "Cloudinary credentials are not configured" });
        }

        res.status(200).json({ url: signedUrl });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
