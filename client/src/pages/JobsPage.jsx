import { useState, useEffect, useCallback } from "react";
import {
    Briefcase,
    Plus,
    Save,
    Pencil,
    Trash2,
    X,
    AlertCircle
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/jobs.css";

const STATUSES = ["Applied", "Interview", "Selected", "Rejected"];
const getToday = () => new Date().toISOString().split("T")[0];

function JobsPage() {
    const { showToast } = useToast();

    const [applications, setApplications] = useState([]);
    const [counts, setCounts] = useState({
        All: 0,
        Applied: 0,
        Interview: 0,
        Selected: 0,
        Rejected: 0
    });
    const [statusFilter, setStatusFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState({
        company: "",
        role: "",
        date: getToday(),
        status: "Applied"
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [jobToDelete, setJobToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const loadApplications = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const params = {};
            if (statusFilter !== "All") {
                params.status = statusFilter;
            }
            const res = await api.get("/jobs", { params });
            setApplications(res.data.applications);
            setCounts(res.data.counts);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load job applications");
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    useEffect(() => {
        loadApplications();
    }, [loadApplications]);

    const validate = () => {
        const errors = {};
        if (form.company.trim().length < 2) {
            errors.company = "Company name must be at least 2 characters.";
        }
        if (form.role.trim().length < 2) {
            errors.role = "Job role must be at least 2 characters.";
        }
        if (!form.date) {
            errors.date = "Application date is required.";
        }
        if (!STATUSES.includes(form.status)) {
            errors.status = "Select a valid status.";
        }
        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const resetForm = () => {
        setForm({
            company: "",
            role: "",
            date: getToday(),
            status: "Applied"
        });
        setFieldErrors({});
        setServerError("");
        setEditingId(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        if (!validate()) return;

        setSaving(true);
        const payload = {
            company: form.company.trim(),
            role: form.role.trim(),
            date: form.date,
            status: form.status
        };

        try {
            if (editingId) {
                await api.put(`/jobs/${editingId}`, payload);
                showToast("Application updated", "success");
            } else {
                await api.post("/jobs", payload);
                showToast("Job application added", "success");
            }
            resetForm();
            await loadApplications();
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to save application";
            setServerError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (job) => {
        setEditingId(job._id);
        setForm({
            company: job.company || "",
            role: job.role || "",
            date: job.date ? new Date(job.date).toISOString().split("T")[0] : getToday(),
            status: job.status || "Applied"
        });
        setFieldErrors({});
        setServerError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleQuickStatusChange = async (job, nextStatus) => {
        if (job.status === nextStatus) return;
        try {
            const res = await api.put(`/jobs/${job._id}`, { status: nextStatus });
            setCounts(res.data.counts);
            setApplications(prev => {
                if (statusFilter !== "All" && statusFilter !== nextStatus) {
                    return prev.filter(item => item._id !== job._id);
                }
                return prev.map(item => (item._id === job._id ? res.data.application : item));
            });
            showToast(`Status updated to ${nextStatus}`, "info");
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update status", "error");
        }
    };

    const handleConfirmDelete = async () => {
        if (!jobToDelete) return;
        setDeleting(true);
        try {
            const res = await api.delete(`/jobs/${jobToDelete._id}`);
            setCounts(res.data.counts);
            setApplications(prev => prev.filter(item => item._id !== jobToDelete._id));
            if (editingId === jobToDelete._id) {
                resetForm();
            }
            showToast("Application removed", "success");
            setJobToDelete(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete application", "error");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <TaskLayout
            taskNumber="15"
            title="Job Application Tracker"
            subtitle="Track applications across Applied, Interview, Selected, and Rejected stages with Mongoose enum validation and live status counts."
        >
            <div className="jobs-workspace">
                {/* Status Summary Cards */}
                <section className="jobs-summary-grid" aria-label="Application status counts">
                    <button
                        type="button"
                        className={`ui-card jobs-stat-card${statusFilter === "All" ? " is-active" : ""}`}
                        onClick={() => setStatusFilter("All")}
                    >
                        <span className="jobs-stat-label">All Applications</span>
                        <strong className="jobs-stat-count">{counts.All}</strong>
                    </button>

                    {STATUSES.map(status => (
                        <button
                            key={status}
                            type="button"
                            className={`ui-card jobs-stat-card jobs-stat-${status.toLowerCase()}${statusFilter === status ? " is-active" : ""}`}
                            onClick={() => setStatusFilter(status)}
                        >
                            <span className="jobs-stat-label">{status}</span>
                            <strong className="jobs-stat-count">{counts[status] || 0}</strong>
                        </button>
                    ))}
                </section>

                {/* Add / Edit Application Form */}
                <form className="ui-card jobs-form-card" onSubmit={handleSubmit} noValidate>
                    <div className="jobs-form-head">
                        <h2>{editingId ? "Edit Job Application" : "Add Job Application"}</h2>
                        {editingId && (
                            <button
                                type="button"
                                className="ui-btn ui-btn-ghost ui-btn-sm"
                                onClick={resetForm}
                            >
                                <X size={15} strokeWidth={2} aria-hidden="true" />
                                <span>Cancel Edit</span>
                            </button>
                        )}
                    </div>

                    {serverError && (
                        <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                            <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                            <span>{serverError}</span>
                        </div>
                    )}

                    <div className="jobs-form-grid">
                        <div className="ui-field">
                            <label className="ui-label" htmlFor="job-company">
                                Company Name <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <input
                                id="job-company"
                                type="text"
                                placeholder="e.g. Acme Tech"
                                className={`ui-input${fieldErrors.company ? " is-invalid" : ""}`}
                                value={form.company}
                                onChange={(e) => {
                                    setForm(prev => ({ ...prev, company: e.target.value }));
                                    setFieldErrors(prev => ({ ...prev, company: "" }));
                                }}
                            />
                            {fieldErrors.company && (
                                <p className="ui-field-error" role="alert">{fieldErrors.company}</p>
                            )}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="job-role">
                                Job Role <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <input
                                id="job-role"
                                type="text"
                                placeholder="e.g. MERN Stack Intern"
                                className={`ui-input${fieldErrors.role ? " is-invalid" : ""}`}
                                value={form.role}
                                onChange={(e) => {
                                    setForm(prev => ({ ...prev, role: e.target.value }));
                                    setFieldErrors(prev => ({ ...prev, role: "" }));
                                }}
                            />
                            {fieldErrors.role && (
                                <p className="ui-field-error" role="alert">{fieldErrors.role}</p>
                            )}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="job-date">
                                Applied Date <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <input
                                id="job-date"
                                type="date"
                                className={`ui-input${fieldErrors.date ? " is-invalid" : ""}`}
                                value={form.date}
                                onChange={(e) => {
                                    setForm(prev => ({ ...prev, date: e.target.value }));
                                    setFieldErrors(prev => ({ ...prev, date: "" }));
                                }}
                            />
                            {fieldErrors.date && (
                                <p className="ui-field-error" role="alert">{fieldErrors.date}</p>
                            )}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="job-status">
                                Status <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <select
                                id="job-status"
                                className={`ui-select${fieldErrors.status ? " is-invalid" : ""}`}
                                value={form.status}
                                onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}
                            >
                                {STATUSES.map(status => (
                                    <option key={status} value={status}>{status}</option>
                                ))}
                            </select>
                            {fieldErrors.status && (
                                <p className="ui-field-error" role="alert">{fieldErrors.status}</p>
                            )}
                        </div>
                    </div>

                    <div className="jobs-form-actions">
                        <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                            {saving ? (
                                <>
                                    <span className="ui-spinner" aria-hidden="true" />
                                    <span>Saving...</span>
                                </>
                            ) : editingId ? (
                                <>
                                    <Save size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Update Application</span>
                                </>
                            ) : (
                                <>
                                    <Plus size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Add Application</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Filter + Applications List */}
                <section className="ui-card jobs-list-card" aria-label="Job applications">
                    <div className="jobs-list-toolbar">
                        <h2>
                            {statusFilter === "All" ? "All Applications" : `${statusFilter} Applications`} ({applications.length})
                        </h2>

                        <div className="jobs-filter-pills" role="group" aria-label="Filter by status">
                            {["All", ...STATUSES].map(status => (
                                <button
                                    key={status}
                                    type="button"
                                    className={`jobs-filter-btn${statusFilter === status ? " is-active" : ""}`}
                                    aria-pressed={statusFilter === status}
                                    onClick={() => setStatusFilter(status)}
                                >
                                    {status} ({counts[status] || 0})
                                </button>
                            ))}
                        </div>
                    </div>

                    {loadError && (
                        <div className="ui-alert ui-alert-error" role="alert" style={{ margin: "16px" }}>
                            <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                            <span>{loadError}</span>
                        </div>
                    )}

                    {loading ? (
                        <div className="ui-loading-box">
                            <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                            <span>Loading applications...</span>
                        </div>
                    ) : applications.length === 0 ? (
                        <div className="jobs-empty">
                            <div className="ui-empty-icon" aria-hidden="true">
                                <Briefcase size={22} strokeWidth={1.8} />
                            </div>
                            <h3>No applications found</h3>
                            <p>
                                {statusFilter === "All"
                                    ? "Add your first job application using the form above."
                                    : `No applications currently marked as ${statusFilter}.`}
                            </p>
                        </div>
                    ) : (
                        <div className="jobs-table-wrap">
                            <table className="jobs-table">
                                <thead>
                                    <tr>
                                        <th>Company</th>
                                        <th>Role</th>
                                        <th>Applied Date</th>
                                        <th>Status</th>
                                        <th className="jobs-actions-col">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {applications.map(job => (
                                        <tr
                                            key={job._id}
                                            className={editingId === job._id ? "is-editing-row" : ""}
                                        >
                                            <td data-label="Company" className="job-company-cell">
                                                {job.company}
                                            </td>
                                            <td data-label="Role">{job.role}</td>
                                            <td data-label="Applied Date" className="job-date-cell">
                                                {new Date(job.date).toLocaleDateString()}
                                            </td>
                                            <td data-label="Status">
                                                <div className="job-status-cell">
                                                    <span className={`job-status-badge is-${job.status.toLowerCase()}`}>
                                                        {job.status}
                                                    </span>
                                                    <select
                                                        aria-label={`Change status for ${job.company}`}
                                                        className="ui-select job-inline-status-select"
                                                        value={job.status}
                                                        onChange={(e) => handleQuickStatusChange(job, e.target.value)}
                                                    >
                                                        {STATUSES.map(st => (
                                                            <option key={st} value={st}>{st}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </td>
                                            <td data-label="Actions" className="jobs-actions-cell">
                                                <div className="jobs-row-actions">
                                                    <button
                                                        type="button"
                                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                                        onClick={() => startEdit(job)}
                                                    >
                                                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                                                        <span>Edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="ui-btn ui-btn-ghost ui-btn-sm jobs-delete-btn"
                                                        onClick={() => setJobToDelete(job)}
                                                        aria-label={`Delete ${job.company}`}
                                                    >
                                                        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                                                        <span>Delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

            <ConfirmDialog
                open={Boolean(jobToDelete)}
                title="Delete Job Application?"
                message={`Remove your application to ${jobToDelete?.company || "this company"} (${jobToDelete?.role || ""})?`}
                confirmLabel="Delete Application"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setJobToDelete(null)}
            />
        </TaskLayout>
    );
}

export default JobsPage;
