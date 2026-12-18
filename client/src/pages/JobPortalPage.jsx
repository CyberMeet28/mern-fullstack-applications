import { useState, useEffect, useCallback } from "react";
import {
    Briefcase,
    MapPin,
    Upload,
    FileText,
    Plus,
    Pencil,
    Trash2,
    Send
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/jobPortal.css";

const APP_STATUSES = ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"];

function JobPortalPage() {
    const { user, refreshUser } = useAuth();
    const { showToast } = useToast();

    const portalRole = user?.portalRole || "candidate";
    const [activeTab, setActiveTab] = useState("browse"); // browse | applications | recruiter

    // Candidate discovery state
    const [jobs, setJobs] = useState([]);
    const [selectedJob, setSelectedJob] = useState(null);
    const [search, setSearch] = useState("");
    const [skillFilter, setSkillFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [loadingJobs, setLoadingJobs] = useState(true);
    const [coverNote, setCoverNote] = useState("");
    const [applying, setApplying] = useState(false);

    // Resume & candidate applications
    const [uploadingResume, setUploadingResume] = useState(false);
    const [myApplications, setMyApplications] = useState([]);

    // Recruiter state
    const [myJobs, setMyJobs] = useState([]);
    const [editingJobId, setEditingJobId] = useState(null);
    const [jobForm, setJobForm] = useState({
        title: "",
        company: "",
        location: "",
        skills: "",
        salary: "",
        description: ""
    });
    const [savingJob, setSavingJob] = useState(false);
    const [deleteJobTarget, setDeleteJobTarget] = useState(null);
    const [deletingJob, setDeletingJob] = useState(false);

    const [applicantsJob, setApplicantsJob] = useState(null);
    const [applicants, setApplicants] = useState([]);

    const loadJobs = useCallback(async () => {
        setLoadingJobs(true);
        try {
            const res = await api.get("/portal/jobs", {
                params: {
                    search: search.trim(),
                    skill: skillFilter.trim(),
                    location: locationFilter.trim()
                }
            });
            setJobs(res.data);
            setSelectedJob(prev => {
                if (prev && res.data.some(j => j._id === prev._id)) {
                    return res.data.find(j => j._id === prev._id);
                }
                return res.data[0] || null;
            });
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load jobs", "error");
        } finally {
            setLoadingJobs(false);
        }
    }, [search, skillFilter, locationFilter, showToast]);

    const loadMyApplications = useCallback(async () => {
        try {
            const res = await api.get("/portal/applications/mine");
            setMyApplications(res.data);
        } catch {
            // Non-blocking
        }
    }, []);

    const loadMyJobs = useCallback(async () => {
        try {
            const res = await api.get("/portal/jobs/mine");
            setMyJobs(res.data);
        } catch {
            // Non-blocking
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadJobs();
        }, 200);
        return () => clearTimeout(timer);
    }, [loadJobs]);

    useEffect(() => {
        if (portalRole === "candidate") {
            loadMyApplications();
        } else {
            loadMyJobs();
        }
    }, [portalRole, loadMyApplications, loadMyJobs]);

    const handleRoleSwitch = async (nextRole) => {
        if (nextRole === portalRole) return;
        try {
            await api.patch("/portal/role", { portalRole: nextRole });
            await refreshUser();
            setActiveTab(nextRole === "recruiter" ? "recruiter" : "browse");
            showToast(`Switched to ${nextRole} mode`, "info");
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to switch role", "error");
        }
    };

    const handleResumeUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const formData = new FormData();
        formData.append("resume", file);

        setUploadingResume(true);
        try {
            await api.post("/portal/resume", formData);
            await refreshUser();
            showToast("Resume uploaded securely!", "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Resume upload failed", "error");
        } finally {
            setUploadingResume(false);
        }
    };

    const handleApply = async (e) => {
        e.preventDefault();
        if (!selectedJob) return;
        setApplying(true);
        try {
            await api.post(`/portal/jobs/${selectedJob._id}/apply`, { coverNote });
            showToast("Application submitted!", "success");
            setCoverNote("");
            await loadMyApplications();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not submit application", "error");
        } finally {
            setApplying(false);
        }
    };

    const handleSaveJob = async (e) => {
        e.preventDefault();
        setSavingJob(true);
        try {
            if (editingJobId) {
                await api.put(`/portal/jobs/${editingJobId}`, jobForm);
                showToast("Job listing updated", "success");
            } else {
                await api.post("/portal/jobs", jobForm);
                showToast("Job listing published", "success");
            }
            setEditingJobId(null);
            setJobForm({ title: "", company: "", location: "", skills: "", salary: "", description: "" });
            await Promise.all([loadMyJobs(), loadJobs()]);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save job", "error");
        } finally {
            setSavingJob(false);
        }
    };

    const handleToggleOpen = async (job) => {
        try {
            await api.put(`/portal/jobs/${job._id}`, { open: !job.open });
            showToast(job.open ? "Job closed" : "Job reopened", "info");
            await Promise.all([loadMyJobs(), loadJobs()]);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to update job", "error");
        }
    };

    const handleDeleteJob = async () => {
        if (!deleteJobTarget) return;
        setDeletingJob(true);
        try {
            await api.delete(`/portal/jobs/${deleteJobTarget._id}`);
            showToast("Job deleted", "info");
            setDeleteJobTarget(null);
            if (applicantsJob?._id === deleteJobTarget._id) {
                setApplicantsJob(null);
                setApplicants([]);
            }
            await Promise.all([loadMyJobs(), loadJobs()]);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to delete job", "error");
        } finally {
            setDeletingJob(false);
        }
    };

    const handleViewApplicants = async (job) => {
        setApplicantsJob(job);
        try {
            const res = await api.get(`/portal/jobs/${job._id}/applications`);
            setApplicants(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load applicants", "error");
        }
    };

    const handleStatusChange = async (appId, status) => {
        try {
            const res = await api.patch(`/portal/applications/${appId}/status`, { status });
            setApplicants(prev => prev.map(a => (a._id === appId ? { ...a, status } : a)));
            if (res.data.emailStatus && !res.data.emailStatus.configured) {
                showToast(`Status updated to ${status} (SMTP not configured for email)`, "info");
            } else {
                showToast(`Status updated to ${status}`, "success");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to update status", "error");
        }
    };

    const handleViewResume = async (appId) => {
        try {
            const res = await api.get(`/portal/applications/${appId}/resume`);
            window.open(res.data.url, "_blank", "noopener,noreferrer");
        } catch (err) {
            showToast(err.response?.data?.message || "Resume unavailable", "error");
        }
    };

    return (
        <TaskLayout
            taskNumber="18"
            title="Job Portal"
            subtitle="Recruitment platform for recruiters to publish jobs and candidates to apply with resumes."
        >
            <div className="jp-workspace jp-shell">
                <div className="jp-topbar">
                    <div className="jp-tabs">
                        <button
                            type="button"
                            className={`jp-tab-btn${activeTab === "browse" ? " is-active" : ""}`}
                            onClick={() => setActiveTab("browse")}
                        >
                            Browse Jobs
                        </button>
                        {portalRole === "candidate" && (
                            <button
                                type="button"
                                className={`jp-tab-btn${activeTab === "applications" ? " is-active" : ""}`}
                                onClick={() => setActiveTab("applications")}
                            >
                                My Applications ({myApplications.length})
                            </button>
                        )}
                        {portalRole === "recruiter" && (
                            <button
                                type="button"
                                className={`jp-tab-btn${activeTab === "recruiter" ? " is-active" : ""}`}
                                onClick={() => setActiveTab("recruiter")}
                            >
                                Recruiter Dashboard ({myJobs.length})
                            </button>
                        )}
                    </div>

                    <div className="jp-role-switch" role="group" aria-label="Portal role">
                        <button
                            type="button"
                            className={`jp-role-btn${portalRole === "candidate" ? " is-active" : ""}`}
                            onClick={() => handleRoleSwitch("candidate")}
                        >
                            Candidate
                        </button>
                        <button
                            type="button"
                            className={`jp-role-btn${portalRole === "recruiter" ? " is-active" : ""}`}
                            onClick={() => handleRoleSwitch("recruiter")}
                        >
                            Recruiter
                        </button>
                    </div>
                </div>

                {activeTab === "browse" && (
                    <>
                        <div className="jp-filter-bar">
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Search job title or company..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Filter by skill (e.g. React)"
                                value={skillFilter}
                                onChange={(e) => setSkillFilter(e.target.value)}
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Filter by location..."
                                value={locationFilter}
                                onChange={(e) => setLocationFilter(e.target.value)}
                            />
                        </div>

                        {portalRole === "candidate" && (
                            <div className="jp-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                                <div>
                                    <strong>Candidate Resume</strong>
                                    <p className="ui-field-hint" style={{ margin: "2px 0 0" }}>
                                        {user?.resumePublicId ? "Private resume uploaded on file." : "Upload PDF, DOC, or DOCX (max 5 MB)."}
                                    </p>
                                </div>
                                <label className="ui-btn ui-btn-secondary ui-btn-sm">
                                    <Upload size={15} />
                                    <span>{uploadingResume ? "Uploading..." : "Upload Resume"}</span>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx"
                                        style={{ display: "none" }}
                                        onChange={handleResumeUpload}
                                    />
                                </label>
                            </div>
                        )}

                        {loadingJobs ? (
                            <div className="ui-loading-box">
                                <span className="ui-spinner ui-spinner-dark" />
                                <span>Loading job listings...</span>
                            </div>
                        ) : jobs.length === 0 ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon"><Briefcase size={22} /></div>
                                <h3>No job listings found</h3>
                                <p>Switch to Recruiter mode to publish your first job opening.</p>
                            </div>
                        ) : (
                            <div className="jp-grid">
                                <div className="jp-card">
                                    <h2 style={{ margin: "0 0 14px", fontSize: "18px" }}>Openings ({jobs.length})</h2>
                                    {jobs.map(job => (
                                        <div
                                            key={job._id}
                                            className={`jp-job-item${selectedJob?._id === job._id ? " is-selected" : ""}`}
                                            onClick={() => setSelectedJob(job)}
                                        >
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                <strong>{job.title}</strong>
                                                <span className={`jp-status-badge ${job.open ? "jp-status-open" : "jp-status-closed"}`}>
                                                    {job.open ? "Open" : "Closed"}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: "13.5px", color: "var(--jp-slate)", marginTop: "4px" }}>
                                                {job.company} · <MapPin size={12} style={{ verticalAlign: "middle" }} /> {job.location}
                                            </div>
                                            <div className="jp-skills">
                                                {job.skills.map(s => <span key={s} className="jp-skill-tag">{s}</span>)}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="jp-card">
                                    {!selectedJob ? (
                                        <p style={{ color: "var(--jp-muted)" }}>Select a job to view details.</p>
                                    ) : (
                                        <div style={{ display: "grid", gap: "12px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <h2 style={{ margin: 0 }}>{selectedJob.title}</h2>
                                                <span className={`jp-status-badge ${selectedJob.open ? "jp-status-open" : "jp-status-closed"}`}>
                                                    {selectedJob.open ? "Open" : "Closed"}
                                                </span>
                                            </div>
                                            <div><strong>Company:</strong> {selectedJob.company}</div>
                                            <div><strong>Location:</strong> {selectedJob.location}</div>
                                            {selectedJob.salary && <div><strong>Salary:</strong> {selectedJob.salary}</div>}
                                            <p style={{ margin: 0, color: "var(--jp-slate)", lineHeight: 1.55 }}>
                                                {selectedJob.description || "No additional description provided."}
                                            </p>
                                            <div className="jp-skills">
                                                {selectedJob.skills.map(s => <span key={s} className="jp-skill-tag">{s}</span>)}
                                            </div>

                                            {portalRole === "candidate" && selectedJob.open && (
                                                <form onSubmit={handleApply} style={{ display: "grid", gap: "10px", marginTop: "10px", paddingTop: "12px", borderTop: "1px solid var(--jp-border)" }}>
                                                    <textarea
                                                        className="ui-textarea"
                                                        placeholder="Short cover note (optional)..."
                                                        value={coverNote}
                                                        onChange={(e) => setCoverNote(e.target.value)}
                                                        maxLength={600}
                                                    />
                                                    <button type="submit" className="ui-btn ui-btn-primary" disabled={applying}>
                                                        <Send size={15} />
                                                        <span>{applying ? "Submitting..." : "Apply Now"}</span>
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {activeTab === "applications" && portalRole === "candidate" && (
                    <div className="jp-card">
                        <h2 style={{ margin: "0 0 14px" }}>My Applications</h2>
                        {myApplications.length === 0 ? (
                            <p style={{ color: "var(--jp-muted)" }}>You have not applied to any jobs yet.</p>
                        ) : (
                            <div style={{ display: "grid", gap: "12px" }}>
                                {myApplications.map(app => (
                                    <div key={app._id} style={{ border: "1px solid var(--jp-border)", borderRadius: "8px", padding: "14px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                                        <div>
                                            <strong>{app.jobId?.title || "Job"}</strong>
                                            <div style={{ fontSize: "13px", color: "var(--jp-muted)" }}>
                                                {app.jobId?.company} · {app.jobId?.location}
                                            </div>
                                        </div>
                                        <span className={`jp-status-badge jp-status-${app.status.toLowerCase()}`}>
                                            {app.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === "recruiter" && portalRole === "recruiter" && (
                    <div className="jp-grid">
                        <form className="jp-card" onSubmit={handleSaveJob} style={{ display: "grid", gap: "12px" }}>
                            <h2 style={{ margin: 0 }}>{editingJobId ? "Edit Job Listing" : "Post a New Job"}</h2>
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Job Title *"
                                value={jobForm.title}
                                onChange={(e) => setJobForm(p => ({ ...p, title: e.target.value }))}
                                required
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Company Name *"
                                value={jobForm.company}
                                onChange={(e) => setJobForm(p => ({ ...p, company: e.target.value }))}
                                required
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Location *"
                                value={jobForm.location}
                                onChange={(e) => setJobForm(p => ({ ...p, location: e.target.value }))}
                                required
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Skills (comma-separated, e.g. React, Node, MongoDB) *"
                                value={jobForm.skills}
                                onChange={(e) => setJobForm(p => ({ ...p, skills: e.target.value }))}
                                required
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Salary (optional, e.g. ₹6 LPA)"
                                value={jobForm.salary}
                                onChange={(e) => setJobForm(p => ({ ...p, salary: e.target.value }))}
                            />
                            <textarea
                                className="ui-textarea"
                                placeholder="Job description..."
                                value={jobForm.description}
                                onChange={(e) => setJobForm(p => ({ ...p, description: e.target.value }))}
                            />
                            <div style={{ display: "flex", gap: "8px" }}>
                                <button type="submit" className="ui-btn ui-btn-primary" disabled={savingJob}>
                                    <Plus size={15} />
                                    <span>{savingJob ? "Saving..." : editingJobId ? "Update Job" : "Publish Job"}</span>
                                </button>
                                {editingJobId && (
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-secondary"
                                        onClick={() => {
                                            setEditingJobId(null);
                                            setJobForm({ title: "", company: "", location: "", skills: "", salary: "", description: "" });
                                        }}
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </form>

                        <div style={{ display: "grid", gap: "16px" }}>
                            <div className="jp-card">
                                <h2 style={{ margin: "0 0 12px" }}>My Job Listings ({myJobs.length})</h2>
                                {myJobs.length === 0 ? (
                                    <p style={{ color: "var(--jp-muted)" }}>No jobs posted yet.</p>
                                ) : (
                                    myJobs.map(job => (
                                        <div key={job._id} style={{ border: "1px solid var(--jp-border)", borderRadius: "8px", padding: "12px", marginBottom: "10px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                <strong>{job.title}</strong>
                                                <span className={`jp-status-badge ${job.open ? "jp-status-open" : "jp-status-closed"}`}>
                                                    {job.open ? "Open" : "Closed"}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: "13px", color: "var(--jp-muted)", margin: "4px 0 10px" }}>
                                                {job.company} · {job.location}
                                            </div>
                                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => handleViewApplicants(job)}>
                                                    Applicants
                                                </button>
                                                <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => handleToggleOpen(job)}>
                                                    {job.open ? "Close" : "Reopen"}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                                    onClick={() => {
                                                        setEditingJobId(job._id);
                                                        setJobForm({
                                                            title: job.title,
                                                            company: job.company,
                                                            location: job.location,
                                                            skills: (job.skills || []).join(", "),
                                                            salary: job.salary || "",
                                                            description: job.description || ""
                                                        });
                                                    }}
                                                >
                                                    <Pencil size={13} />
                                                </button>
                                                <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => setDeleteJobTarget(job)}>
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            {applicantsJob && (
                                <div className="jp-card">
                                    <h2 style={{ margin: "0 0 12px" }}>Applicants for {applicantsJob.title}</h2>
                                    {applicants.length === 0 ? (
                                        <p style={{ color: "var(--jp-muted)" }}>No candidates have applied yet.</p>
                                    ) : (
                                        <div style={{ display: "grid", gap: "10px" }}>
                                            {applicants.map(app => (
                                                <div key={app._id} style={{ border: "1px solid var(--jp-border)", borderRadius: "8px", padding: "12px", display: "grid", gap: "8px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                        <div>
                                                            <strong>{app.candidateId?.name}</strong>
                                                            <div style={{ fontSize: "12.5px", color: "var(--jp-muted)" }}>{app.candidateId?.email}</div>
                                                        </div>
                                                        <select
                                                            className="ui-select"
                                                            style={{ width: "auto" }}
                                                            value={app.status}
                                                            onChange={(e) => handleStatusChange(app._id, e.target.value)}
                                                        >
                                                            {APP_STATUSES.map(st => (
                                                                <option key={st} value={st}>{st}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    {app.hasResume && (
                                                        <div>
                                                            <button
                                                                type="button"
                                                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                                                onClick={() => handleViewResume(app._id)}
                                                            >
                                                                <FileText size={14} />
                                                                <span>View Private Resume</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(deleteJobTarget)}
                title="Delete Job Listing?"
                message={`Delete "${deleteJobTarget?.title || ""}" and all its applications?`}
                confirmLabel="Delete"
                loading={deletingJob}
                onConfirm={handleDeleteJob}
                onCancel={() => setDeleteJobTarget(null)}
            />
        </TaskLayout>
    );
}

export default JobPortalPage;
