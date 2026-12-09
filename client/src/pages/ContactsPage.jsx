import { useState, useEffect, useCallback } from "react";
import { User, Mail, Phone, Search, Pencil, Trash2, Plus, Save, X, Users, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/contacts.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateContactForm = (values) => {
    const errors = {};
    const name = values.name.trim();
    const email = values.email.trim();
    const phone = values.phone.trim();

    if (!name) {
        errors.name = "Contact name is required.";
    } else if (name.length < 2) {
        errors.name = "Name must be at least 2 characters.";
    }

    if (!email) {
        errors.email = "Email address is required.";
    } else if (!EMAIL_REGEX.test(email)) {
        errors.email = "Please enter a valid email address.";
    }

    if (!phone) {
        errors.phone = "Phone number is required.";
    } else if (!/^[+\d\s()-]+$/.test(phone)) {
        errors.phone = "Phone number can only include digits, spaces, +, -, and parentheses.";
    } else {
        const digits = phone.replace(/\D/g, "");
        if (digits.length < 10 || digits.length > 15) {
            errors.phone = "Phone number must contain 10 to 15 digits.";
        }
    }

    return errors;
};

function ContactsPage() {
    const { showToast } = useToast();

    const [contacts, setContacts] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState({ name: "", email: "", phone: "" });
    const [touched, setTouched] = useState({ name: false, email: false, phone: false });
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [saving, setSaving] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [contactToDelete, setContactToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const loadContacts = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get("/contacts");
            setContacts(res.data);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load contacts");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadContacts();
    }, [loadContacts]);

    const handleFieldChange = (field, value) => {
        const nextForm = { ...form, [field]: value };
        setForm(nextForm);
        setServerError("");

        if (touched[field] || fieldErrors[field]) {
            const nextErrors = validateContactForm(nextForm);
            setFieldErrors(prev => ({ ...prev, [field]: nextErrors[field] }));
        }
    };

    const handleBlur = (field) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        const nextErrors = validateContactForm(form);
        setFieldErrors(prev => ({ ...prev, [field]: nextErrors[field] }));
    };

    const resetForm = () => {
        setForm({ name: "", email: "", phone: "" });
        setTouched({ name: false, email: false, phone: false });
        setFieldErrors({});
        setServerError("");
        setEditingId(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        setTouched({ name: true, email: true, phone: true });

        const errors = validateContactForm(form);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            return;
        }

        setSaving(true);
        const payload = {
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim()
        };

        try {
            if (editingId) {
                const res = await api.put(`/contacts/${editingId}`, payload);
                setContacts(prev => prev.map(item => (item._id === editingId ? res.data : item)));
                showToast("Contact updated successfully", "success");
            } else {
                const res = await api.post("/contacts", payload);
                setContacts(prev => [res.data, ...prev]);
                showToast("Contact added successfully", "success");
            }
            resetForm();
        } catch (err) {
            const data = err.response?.data;
            if (data?.errors) {
                setFieldErrors(prev => ({ ...prev, ...data.errors }));
            }
            setServerError(data?.message || "Could not save contact");
            showToast(data?.message || "Could not save contact", "error");
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (contact) => {
        setEditingId(contact._id);
        setForm({
            name: contact.name || "",
            email: contact.email || "",
            phone: contact.phone || ""
        });
        setTouched({ name: false, email: false, phone: false });
        setFieldErrors({});
        setServerError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleConfirmDelete = async () => {
        if (!contactToDelete) return;
        setDeleting(true);
        try {
            await api.delete(`/contacts/${contactToDelete._id}`);
            setContacts(prev => prev.filter(item => item._id !== contactToDelete._id));
            if (editingId === contactToDelete._id) {
                resetForm();
            }
            showToast("Contact deleted", "success");
            setContactToDelete(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Delete failed", "error");
        } finally {
            setDeleting(false);
        }
    };

    const filteredContacts = contacts.filter(contact => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            contact.name.toLowerCase().includes(q) ||
            contact.email.toLowerCase().includes(q) ||
            contact.phone.toLowerCase().includes(q)
        );
    });

    return (
        <TaskLayout
            taskNumber="07"
            title="Contact Manager"
            subtitle="Save and manage contacts with dual frontend/Mongoose validation, centralized Express error handling, and delete confirmation."
        >
            <div className="contacts-workspace">
                <form className="ui-card contacts-form-card" onSubmit={handleSubmit} noValidate>
                    <div className="contacts-form-head">
                        <h2>{editingId ? "Edit Contact" : "Add New Contact"}</h2>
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
                        <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "16px" }}>
                            <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                            <span>{serverError}</span>
                        </div>
                    )}

                    <div className="contacts-form-grid">
                        <div className="ui-field">
                            <label className="ui-label" htmlFor="contact-name">
                                Full Name <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <div className="contacts-input-wrap">
                                <User size={16} className="contacts-input-icon" aria-hidden="true" />
                                <input
                                    id="contact-name"
                                    type="text"
                                    placeholder="e.g. Priya Sharma"
                                    className={`ui-input contacts-input-padded${fieldErrors.name ? " is-invalid" : ""}`}
                                    value={form.name}
                                    onChange={(e) => handleFieldChange("name", e.target.value)}
                                    onBlur={() => handleBlur("name")}
                                    aria-invalid={Boolean(fieldErrors.name)}
                                    aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
                                />
                            </div>
                            {fieldErrors.name && (
                                <p id="contact-name-error" className="ui-field-error" role="alert">
                                    {fieldErrors.name}
                                </p>
                            )}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="contact-email">
                                Email Address <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <div className="contacts-input-wrap">
                                <Mail size={16} className="contacts-input-icon" aria-hidden="true" />
                                <input
                                    id="contact-email"
                                    type="email"
                                    placeholder="priya@example.com"
                                    className={`ui-input contacts-input-padded${fieldErrors.email ? " is-invalid" : ""}`}
                                    value={form.email}
                                    onChange={(e) => handleFieldChange("email", e.target.value)}
                                    onBlur={() => handleBlur("email")}
                                    aria-invalid={Boolean(fieldErrors.email)}
                                    aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
                                />
                            </div>
                            {fieldErrors.email && (
                                <p id="contact-email-error" className="ui-field-error" role="alert">
                                    {fieldErrors.email}
                                </p>
                            )}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="contact-phone">
                                Phone Number <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <div className="contacts-input-wrap">
                                <Phone size={16} className="contacts-input-icon" aria-hidden="true" />
                                <input
                                    id="contact-phone"
                                    type="tel"
                                    placeholder="+91 98765 43210"
                                    className={`ui-input contacts-input-padded${fieldErrors.phone ? " is-invalid" : ""}`}
                                    value={form.phone}
                                    onChange={(e) => handleFieldChange("phone", e.target.value)}
                                    onBlur={() => handleBlur("phone")}
                                    aria-invalid={Boolean(fieldErrors.phone)}
                                    aria-describedby={fieldErrors.phone ? "contact-phone-error" : "contact-phone-hint"}
                                />
                            </div>
                            {fieldErrors.phone ? (
                                <p id="contact-phone-error" className="ui-field-error" role="alert">
                                    {fieldErrors.phone}
                                </p>
                            ) : (
                                <p id="contact-phone-hint" className="ui-field-hint">
                                    Must contain 10 to 15 digits.
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="contacts-form-actions">
                        <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                            {saving ? (
                                <>
                                    <span className="ui-spinner" aria-hidden="true" />
                                    <span>Saving...</span>
                                </>
                            ) : editingId ? (
                                <>
                                    <Save size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Update Contact</span>
                                </>
                            ) : (
                                <>
                                    <Plus size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Save Contact</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>

                <section className="ui-card contacts-list-card" aria-label="Saved contacts">
                    <div className="contacts-list-toolbar">
                        <div>
                            <h2>Saved Contacts ({filteredContacts.length})</h2>
                        </div>

                        <div className="contacts-search-wrap">
                            <Search size={16} className="contacts-input-icon" aria-hidden="true" />
                            <input
                                type="search"
                                className="ui-input contacts-input-padded"
                                placeholder="Filter by name, email, or phone..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                aria-label="Filter contacts"
                            />
                        </div>
                    </div>

                    {loadError && (
                        <div className="ui-alert ui-alert-error" role="alert" style={{ margin: "16px" }}>
                            <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                            <span>{loadError}</span>
                        </div>
                    )}

                    {loading ? (
                        <div className="ui-loading-box">
                            <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                            <span>Loading contacts...</span>
                        </div>
                    ) : filteredContacts.length === 0 ? (
                        <div className="contacts-empty">
                            <div className="ui-empty-icon" aria-hidden="true">
                                <Users size={22} strokeWidth={1.8} />
                            </div>
                            <h3>{search.trim() ? "No matching contacts" : "No contacts saved yet"}</h3>
                            <p>
                                {search.trim()
                                    ? "Try a different search keyword."
                                    : "Add a contact using the validated form above."}
                            </p>
                        </div>
                    ) : (
                        <div className="contacts-table-wrap">
                            <table className="contacts-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Phone</th>
                                        <th className="contacts-actions-col">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredContacts.map(contact => (
                                        <tr
                                            key={contact._id}
                                            className={editingId === contact._id ? "is-editing-row" : ""}
                                        >
                                            <td data-label="Name">
                                                <div className="contact-name-cell">
                                                    <span className="contact-initial" aria-hidden="true">
                                                        {contact.name.charAt(0).toUpperCase()}
                                                    </span>
                                                    <span className="contact-name-text">{contact.name}</span>
                                                </div>
                                            </td>
                                            <td data-label="Email" className="contact-email-cell">
                                                {contact.email}
                                            </td>
                                            <td data-label="Phone" className="contact-phone-cell">
                                                {contact.phone}
                                            </td>
                                            <td data-label="Actions" className="contacts-actions-cell">
                                                <div className="contacts-row-actions">
                                                    <button
                                                        type="button"
                                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                                        onClick={() => startEdit(contact)}
                                                    >
                                                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                                                        <span>Edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="ui-btn ui-btn-ghost ui-btn-sm contacts-delete-btn"
                                                        onClick={() => setContactToDelete(contact)}
                                                        aria-label={`Delete ${contact.name}`}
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
                open={Boolean(contactToDelete)}
                title="Delete Contact?"
                message={`Remove ${contactToDelete?.name || "this contact"} (${contactToDelete?.email || ""}) from your contacts?`}
                confirmLabel="Delete Contact"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setContactToDelete(null)}
            />
        </TaskLayout>
    );
}

export default ContactsPage;
