import { useState, useEffect, useCallback } from "react";
import {
    Search,
    ArrowUpDown,
    Plus,
    Save,
    Pencil,
    Trash2,
    ChevronLeft,
    ChevronRight,
    GraduationCap,
    ShieldAlert,
    AlertCircle,
    X
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import "../styles/students.css";

const PAGE_LIMIT = 10;

const emptyForm = {
    name: "",
    rollNumber: "",
    course: "",
    marks: ""
};

function StudentsPage() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const isAdmin = user?.role === "admin";

    const [students, setStudents] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState("createdAt");
    const [order, setOrder] = useState("desc");

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState(emptyForm);
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [studentToDelete, setStudentToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const fetchStudents = useCallback(async (signal) => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get("/students", {
                params: {
                    search: search.trim(),
                    sortBy,
                    order,
                    page,
                    limit: PAGE_LIMIT
                },
                signal
            });
            setStudents(res.data.students);
            setTotal(res.data.total);
            setTotalPages(res.data.totalPages);
        } catch (err) {
            if (!signal?.aborted) {
                setLoadError(err.response?.data?.message || "Failed to load students");
            }
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    }, [search, sortBy, order, page]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetchStudents(controller.signal);
        }, 200);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [fetchStudents]);

    const validateForm = () => {
        const next = {};
        if (!form.name.trim() || form.name.trim().length < 2) {
            next.name = "Student name must be at least 2 characters.";
        }
        if (!form.rollNumber.trim()) {
            next.rollNumber = "Roll number is required.";
        }
        if (!form.course.trim()) {
            next.course = "Course is required.";
        }
        const parsedMarks = Number(form.marks);
        if (form.marks === "" || Number.isNaN(parsedMarks) || parsedMarks < 0 || parsedMarks > 100) {
            next.marks = "Marks must be between 0 and 100.";
        }
        setFieldErrors(next);
        return Object.keys(next).length === 0;
    };

    const resetForm = () => {
        setForm(emptyForm);
        setFieldErrors({});
        setServerError("");
        setEditingId(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        if (!validateForm()) return;

        setSaving(true);
        const payload = {
            name: form.name.trim(),
            rollNumber: form.rollNumber.trim().toUpperCase(),
            course: form.course.trim(),
            marks: Number(form.marks)
        };

        try {
            if (editingId) {
                await api.put(`/students/${editingId}`, payload);
                showToast("Student record updated", "success");
            } else {
                await api.post("/students", payload);
                showToast("Student record added", "success");
            }
            resetForm();
            fetchStudents();
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to save student";
            setServerError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (student) => {
        setEditingId(student._id);
        setForm({
            name: student.name,
            rollNumber: student.rollNumber,
            course: student.course,
            marks: String(student.marks)
        });
        setFieldErrors({});
        setServerError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleConfirmDelete = async () => {
        if (!studentToDelete) return;
        setDeleting(true);
        try {
            await api.delete(`/students/${studentToDelete._id}`);
            if (editingId === studentToDelete._id) {
                resetForm();
            }
            showToast("Student deleted", "success");
            setStudentToDelete(null);

            if (students.length === 1 && page > 1) {
                setPage(prev => prev - 1);
            } else {
                fetchStudents();
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Delete failed", "error");
        } finally {
            setDeleting(false);
        }
    };

    const handleSortColumn = (column) => {
        if (sortBy === column) {
            setOrder(prev => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortBy(column);
            setOrder("asc");
        }
        setPage(1);
    };

    return (
        <TaskLayout
            taskNumber="09"
            title="Student Management"
            subtitle="Browse student records with live search, server-side sorting, and 10-per-page MongoDB pagination. Adding, editing, and deleting are restricted to admin accounts."
        >
            <div className="students-workspace">
                {!isAdmin && (
                    <div className="ui-alert ui-alert-info" role="status">
                        <ShieldAlert size={18} strokeWidth={2} aria-hidden="true" />
                        <span>
                            Signed in as standard user (read-only access). Only admin accounts can add, edit, or delete student records; write requests are enforced with HTTP 403 on the server.
                        </span>
                    </div>
                )}

                {isAdmin && (
                    <form className="ui-card students-form-card" onSubmit={handleSubmit} noValidate>
                        <div className="students-form-head">
                            <h2>{editingId ? "Edit Student Record" : "Add New Student (Admin)"}</h2>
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

                        <div className="students-form-grid">
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="student-name">
                                    Student Name <span className="ui-required" aria-hidden="true">*</span>
                                </label>
                                <input
                                    id="student-name"
                                    type="text"
                                    placeholder="e.g. Rohan Patel"
                                    className={`ui-input${fieldErrors.name ? " is-invalid" : ""}`}
                                    value={form.name}
                                    onChange={(e) => {
                                        setForm(prev => ({ ...prev, name: e.target.value }));
                                        setFieldErrors(prev => ({ ...prev, name: "" }));
                                        setServerError("");
                                    }}
                                />
                                {fieldErrors.name && (
                                    <p className="ui-field-error" role="alert">{fieldErrors.name}</p>
                                )}
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="student-roll">
                                    Roll Number <span className="ui-required" aria-hidden="true">*</span>
                                </label>
                                <input
                                    id="student-roll"
                                    type="text"
                                    placeholder="e.g. CS-101"
                                    className={`ui-input${fieldErrors.rollNumber ? " is-invalid" : ""}`}
                                    value={form.rollNumber}
                                    onChange={(e) => {
                                        setForm(prev => ({ ...prev, rollNumber: e.target.value }));
                                        setFieldErrors(prev => ({ ...prev, rollNumber: "" }));
                                        setServerError("");
                                    }}
                                />
                                {fieldErrors.rollNumber && (
                                    <p className="ui-field-error" role="alert">{fieldErrors.rollNumber}</p>
                                )}
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="student-course">
                                    Course <span className="ui-required" aria-hidden="true">*</span>
                                </label>
                                <input
                                    id="student-course"
                                    type="text"
                                    placeholder="e.g. B.Sc. Computer Science"
                                    className={`ui-input${fieldErrors.course ? " is-invalid" : ""}`}
                                    value={form.course}
                                    onChange={(e) => {
                                        setForm(prev => ({ ...prev, course: e.target.value }));
                                        setFieldErrors(prev => ({ ...prev, course: "" }));
                                        setServerError("");
                                    }}
                                />
                                {fieldErrors.course && (
                                    <p className="ui-field-error" role="alert">{fieldErrors.course}</p>
                                )}
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="student-marks">
                                    Marks (0–100) <span className="ui-required" aria-hidden="true">*</span>
                                </label>
                                <input
                                    id="student-marks"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="1"
                                    placeholder="e.g. 88"
                                    className={`ui-input${fieldErrors.marks ? " is-invalid" : ""}`}
                                    value={form.marks}
                                    onChange={(e) => {
                                        setForm(prev => ({ ...prev, marks: e.target.value }));
                                        setFieldErrors(prev => ({ ...prev, marks: "" }));
                                        setServerError("");
                                    }}
                                />
                                {fieldErrors.marks && (
                                    <p className="ui-field-error" role="alert">{fieldErrors.marks}</p>
                                )}
                            </div>
                        </div>

                        <div className="students-form-actions">
                            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                                {saving ? (
                                    <>
                                        <span className="ui-spinner" aria-hidden="true" />
                                        <span>Saving...</span>
                                    </>
                                ) : editingId ? (
                                    <>
                                        <Save size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>Update Student</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>Add Student</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}

                <section className="ui-card students-table-card" aria-label="Student records">
                    <div className="students-toolbar">
                        <div className="students-search-wrap">
                            <Search size={16} className="students-search-icon" aria-hidden="true" />
                            <input
                                type="search"
                                className="ui-input students-search-input"
                                placeholder="Search by name, roll number, or course..."
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                aria-label="Search students"
                            />
                        </div>

                        <div className="students-sort-controls">
                            <label htmlFor="students-sort-by" className="students-sort-label">Sort:</label>
                            <select
                                id="students-sort-by"
                                className="ui-select students-sort-select"
                                value={sortBy}
                                onChange={(e) => {
                                    setSortBy(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="createdAt">Newest Added</option>
                                <option value="name">Name</option>
                                <option value="rollNumber">Roll Number</option>
                                <option value="course">Course</option>
                                <option value="marks">Marks</option>
                            </select>

                            <button
                                type="button"
                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                onClick={() => {
                                    setOrder(prev => (prev === "asc" ? "desc" : "asc"));
                                    setPage(1);
                                }}
                                aria-label={`Toggle sort direction, currently ${order === "asc" ? "ascending" : "descending"}`}
                            >
                                <ArrowUpDown size={15} strokeWidth={2} aria-hidden="true" />
                                <span>{order === "asc" ? "Asc" : "Desc"}</span>
                            </button>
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
                            <span>Loading students...</span>
                        </div>
                    ) : students.length === 0 ? (
                        <div className="students-empty">
                            <div className="ui-empty-icon" aria-hidden="true">
                                <GraduationCap size={22} strokeWidth={1.8} />
                            </div>
                            <h3>No students found</h3>
                            <p>
                                {search.trim()
                                    ? "No student records matched your search query."
                                    : isAdmin
                                      ? "Add your first student using the form above."
                                      : "No student records have been added by an admin yet."}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="students-table-wrap">
                                <table className="students-table">
                                    <thead>
                                        <tr>
                                            <th>
                                                <button
                                                    type="button"
                                                    className="students-th-btn"
                                                    onClick={() => handleSortColumn("rollNumber")}
                                                >
                                                    Roll No {sortBy === "rollNumber" ? (order === "asc" ? "↑" : "↓") : ""}
                                                </button>
                                            </th>
                                            <th>
                                                <button
                                                    type="button"
                                                    className="students-th-btn"
                                                    onClick={() => handleSortColumn("name")}
                                                >
                                                    Name {sortBy === "name" ? (order === "asc" ? "↑" : "↓") : ""}
                                                </button>
                                            </th>
                                            <th>
                                                <button
                                                    type="button"
                                                    className="students-th-btn"
                                                    onClick={() => handleSortColumn("course")}
                                                >
                                                    Course {sortBy === "course" ? (order === "asc" ? "↑" : "↓") : ""}
                                                </button>
                                            </th>
                                            <th>
                                                <button
                                                    type="button"
                                                    className="students-th-btn"
                                                    onClick={() => handleSortColumn("marks")}
                                                >
                                                    Marks {sortBy === "marks" ? (order === "asc" ? "↑" : "↓") : ""}
                                                </button>
                                            </th>
                                            {isAdmin && <th className="students-actions-col">Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {students.map(student => (
                                            <tr key={student._id}>
                                                <td data-label="Roll No" className="student-roll-cell">
                                                    {student.rollNumber}
                                                </td>
                                                <td data-label="Name" className="student-name-cell">
                                                    {student.name}
                                                </td>
                                                <td data-label="Course">{student.course}</td>
                                                <td data-label="Marks">
                                                    <span className={`student-marks-badge${student.marks >= 75 ? " is-high" : student.marks < 40 ? " is-low" : ""}`}>
                                                        {student.marks} / 100
                                                    </span>
                                                </td>
                                                {isAdmin && (
                                                    <td data-label="Actions" className="students-actions-cell">
                                                        <div className="students-row-actions">
                                                            <button
                                                                type="button"
                                                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                                                onClick={() => startEdit(student)}
                                                            >
                                                                <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                                                                <span>Edit</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="ui-btn ui-btn-ghost ui-btn-sm students-delete-btn"
                                                                onClick={() => setStudentToDelete(student)}
                                                                aria-label={`Delete ${student.name}`}
                                                            >
                                                                <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                                                                <span>Delete</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="students-pagination">
                                <span className="students-page-summary">
                                    Showing {(page - 1) * PAGE_LIMIT + 1}–{Math.min(page * PAGE_LIMIT, total)} of {total} students
                                </span>

                                <div className="students-page-buttons">
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                        disabled={page <= 1}
                                        onClick={() => setPage(prev => Math.max(1, prev - 1))}
                                    >
                                        <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>Previous</span>
                                    </button>

                                    <span className="students-page-indicator">
                                        Page {page} of {totalPages}
                                    </span>

                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                        disabled={page >= totalPages}
                                        onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                                    >
                                        <span>Next</span>
                                        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </section>
            </div>

            <ConfirmDialog
                open={Boolean(studentToDelete)}
                title="Delete Student Record?"
                message={`Delete ${studentToDelete?.name || "this student"} (${studentToDelete?.rollNumber || ""})?`}
                confirmLabel="Delete Student"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setStudentToDelete(null)}
            />
        </TaskLayout>
    );
}

export default StudentsPage;
