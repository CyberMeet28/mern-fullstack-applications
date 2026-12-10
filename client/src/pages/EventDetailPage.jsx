import { useState, useEffect, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Calendar,
    MapPin,
    Users,
    CheckCircle2,
    AlertCircle,
    Ticket
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/events.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EventDetailPage() {
    const { id } = useParams();
    const { user } = useAuth();
    const { showToast } = useToast();

    const [event, setEvent] = useState(null);
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [name, setName] = useState(() => user?.name || "");
    const [email, setEmail] = useState(() => user?.email || "");
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const loadEvent = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get(`/events/${id}`);
            setEvent(res.data.event);
            setRegistrations(res.data.registrations || []);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Could not load event details");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadEvent();
    }, [loadEvent]);

    const handleRegister = async (e) => {
        e.preventDefault();
        setSubmitError("");
        setSuccessMsg("");

        const errors = {};
        if (name.trim().length < 2) {
            errors.name = "Name must be at least 2 characters.";
        }
        if (!EMAIL_REGEX.test(email.trim())) {
            errors.email = "Please enter a valid email address.";
        }
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) return;

        setSubmitting(true);
        try {
            const res = await api.post(`/events/${id}/register`, {
                name: name.trim(),
                email: email.trim()
            });
            setEvent(res.data.event);
            setRegistrations(prev => [res.data.registration, ...prev]);
            setSuccessMsg(`Registration confirmed for ${res.data.registration.email}!`);
            showToast("Event registration confirmed", "success");
        } catch (err) {
            const msg = err.response?.data?.message || "Registration failed";
            setSubmitError(msg);
            showToast(msg, "error");
            // Refresh event seat counts in case seats were just filled
            await loadEvent();
        } finally {
            setSubmitting(false);
        }
    };

    const isFull = event ? event.availableSeats <= 0 : false;

    return (
        <TaskLayout
            taskNumber="13"
            title="Event Registration"
            navItems={[{ to: "/events", label: "All Events", end: true }]}
        >
            <div className="event-detail-workspace">
                <Link to="/events" className="event-back-link">
                    <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                    <span>Back to All Events</span>
                </Link>

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading event details...</span>
                    </div>
                ) : loadError ? (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{loadError}</span>
                    </div>
                ) : event && (
                    <div className="event-detail-grid">
                        {/* Left: Event Info + Attendees */}
                        <div className="event-detail-left">
                            <section className="ui-card event-info-card">
                                <span className={`event-seat-pill${isFull ? " is-full" : " is-open"}`}>
                                    {isFull
                                        ? "Fully Booked (0 seats remaining)"
                                        : `${event.availableSeats} of ${event.totalSeats} seats available`}
                                </span>

                                <h1 className="event-detail-title">{event.title}</h1>
                                <p className="event-detail-desc">{event.description}</p>

                                <div className="event-detail-meta">
                                    <div>
                                        <Calendar size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>
                                            {new Date(event.date).toLocaleString(undefined, {
                                                weekday: "short",
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                                hour: "2-digit",
                                                minute: "2-digit"
                                            })}
                                        </span>
                                    </div>
                                    <div>
                                        <MapPin size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>{event.location}</span>
                                    </div>
                                    <div>
                                        <Users size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>
                                            {event.totalSeats - event.availableSeats} registered · {event.availableSeats} open
                                        </span>
                                    </div>
                                </div>
                            </section>

                            <section className="ui-card event-attendees-card" aria-label="Registered attendees">
                                <h2>Registered Attendees ({registrations.length})</h2>
                                {registrations.length === 0 ? (
                                    <p className="event-no-attendees">No registrations yet. Reserve the first seat.</p>
                                ) : (
                                    <ul className="event-attendees-list">
                                        {registrations.map(reg => (
                                            <li key={reg._id} className="event-attendee-row">
                                                <div>
                                                    <strong>{reg.name}</strong>
                                                    <span>{reg.email}</span>
                                                </div>
                                                <span className="event-attendee-date">
                                                    {new Date(reg.createdAt).toLocaleDateString()}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        </div>

                        {/* Right: Registration Form */}
                        <form className="ui-card event-reg-card" onSubmit={handleRegister} noValidate>
                            <h2>Reserve a Seat</h2>
                            <p className="event-reg-sub">
                                Each email address may register once per event while seats remain.
                            </p>

                            {isFull && (
                                <div className="ui-alert ui-alert-error" role="status" style={{ marginBottom: "14px" }}>
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>This event is fully booked. Registrations are closed.</span>
                                </div>
                            )}

                            {submitError && (
                                <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{submitError}</span>
                                </div>
                            )}

                            {successMsg && (
                                <div className="ui-alert ui-alert-success" role="status" style={{ marginBottom: "14px" }}>
                                    <CheckCircle2 size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{successMsg}</span>
                                </div>
                            )}

                            <div className="event-reg-fields">
                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="reg-name">
                                        Attendee Name <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="reg-name"
                                        type="text"
                                        className={`ui-input${fieldErrors.name ? " is-invalid" : ""}`}
                                        placeholder="Enter full name"
                                        value={name}
                                        disabled={isFull}
                                        onChange={(e) => {
                                            setName(e.target.value);
                                            setFieldErrors(prev => ({ ...prev, name: "" }));
                                            setSubmitError("");
                                        }}
                                    />
                                    {fieldErrors.name && (
                                        <p className="ui-field-error" role="alert">{fieldErrors.name}</p>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="reg-email">
                                        Attendee Email <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="reg-email"
                                        type="email"
                                        className={`ui-input${fieldErrors.email ? " is-invalid" : ""}`}
                                        placeholder="attendee@example.com"
                                        value={email}
                                        disabled={isFull}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            setFieldErrors(prev => ({ ...prev, email: "" }));
                                            setSubmitError("");
                                        }}
                                    />
                                    {fieldErrors.email && (
                                        <p className="ui-field-error" role="alert">{fieldErrors.email}</p>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="ui-btn ui-btn-primary event-reg-submit"
                                disabled={isFull || submitting}
                            >
                                {submitting ? (
                                    <>
                                        <span className="ui-spinner" aria-hidden="true" />
                                        <span>Registering...</span>
                                    </>
                                ) : isFull ? (
                                    <span>Fully Booked</span>
                                ) : (
                                    <>
                                        <Ticket size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>Confirm Registration</span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default EventDetailPage;
