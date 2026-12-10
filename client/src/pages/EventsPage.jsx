import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
    Calendar,
    MapPin,
    Users,
    ArrowRight,
    Plus,
    CalendarCheck,
    AlertCircle
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/events.css";

function EventsPage() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const isAdmin = user?.role === "admin";

    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({
        title: "",
        date: "",
        location: "",
        totalSeats: "15",
        description: ""
    });
    const [formError, setFormError] = useState("");
    const [creating, setCreating] = useState(false);

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get("/events");
            setEvents(res.data);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load events");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    const handleCreateEvent = async (e) => {
        e.preventDefault();
        setFormError("");

        if (form.title.trim().length < 3) {
            setFormError("Event title must be at least 3 characters.");
            return;
        }
        if (!form.date) {
            setFormError("Event date and time are required.");
            return;
        }
        if (!form.location.trim()) {
            setFormError("Location is required.");
            return;
        }
        const seats = Number(form.totalSeats);
        if (!Number.isInteger(seats) || seats < 1) {
            setFormError("Total seats must be a whole number of at least 1.");
            return;
        }
        if (!form.description.trim()) {
            setFormError("Description is required.");
            return;
        }

        setCreating(true);
        try {
            await api.post("/events", {
                title: form.title.trim(),
                date: form.date,
                location: form.location.trim(),
                totalSeats: seats,
                description: form.description.trim()
            });
            setForm({ title: "", date: "", location: "", totalSeats: "15", description: "" });
            setShowCreate(false);
            showToast("Event published", "success");
            await loadEvents();
        } catch (err) {
            setFormError(err.response?.data?.message || "Could not create event");
        } finally {
            setCreating(false);
        }
    };

    return (
        <TaskLayout
            taskNumber="13"
            title="Event Registration"
            subtitle="Browse scheduled events, inspect available seat capacity, and open an event page to register with duplicate-email protection."
            navItems={[{ to: "/events", label: "All Events", end: true }]}
        >
            <div className="events-workspace">
                {isAdmin && (
                    <div className="events-admin-bar">
                        <button
                            type="button"
                            className="ui-btn ui-btn-secondary"
                            onClick={() => setShowCreate(prev => !prev)}
                            aria-expanded={showCreate}
                        >
                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                            <span>{showCreate ? "Hide Admin Event Form" : "Create Event (Admin)"}</span>
                        </button>
                    </div>
                )}

                {isAdmin && showCreate && (
                    <form className="ui-card events-create-card" onSubmit={handleCreateEvent} noValidate>
                        <h2>Create New Event</h2>
                        {formError && (
                            <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                <span>{formError}</span>
                            </div>
                        )}
                        <div className="events-create-grid">
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="event-title">Event Title *</label>
                                <input
                                    id="event-title"
                                    type="text"
                                    className="ui-input"
                                    placeholder="e.g. React Performance Lab"
                                    value={form.title}
                                    onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                                />
                            </div>
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="event-date">Date & Time *</label>
                                <input
                                    id="event-date"
                                    type="datetime-local"
                                    className="ui-input"
                                    value={form.date}
                                    onChange={(e) => setForm(prev => ({ ...prev, date: e.target.value }))}
                                />
                            </div>
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="event-location">Location *</label>
                                <input
                                    id="event-location"
                                    type="text"
                                    className="ui-input"
                                    placeholder="e.g. Room 302"
                                    value={form.location}
                                    onChange={(e) => setForm(prev => ({ ...prev, location: e.target.value }))}
                                />
                            </div>
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="event-seats">Total Seats *</label>
                                <input
                                    id="event-seats"
                                    type="number"
                                    min="1"
                                    className="ui-input"
                                    value={form.totalSeats}
                                    onChange={(e) => setForm(prev => ({ ...prev, totalSeats: e.target.value }))}
                                />
                            </div>
                        </div>
                        <div className="ui-field" style={{ marginTop: "14px" }}>
                            <label className="ui-label" htmlFor="event-desc">Description *</label>
                            <textarea
                                id="event-desc"
                                className="ui-textarea"
                                placeholder="Describe the event agenda..."
                                value={form.description}
                                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                            />
                        </div>
                        <div className="events-create-actions">
                            <button type="submit" className="ui-btn ui-btn-primary" disabled={creating}>
                                {creating ? "Publishing..." : "Publish Event"}
                            </button>
                        </div>
                    </form>
                )}

                {loadError && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{loadError}</span>
                    </div>
                )}

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading upcoming events...</span>
                    </div>
                ) : events.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <CalendarCheck size={22} strokeWidth={1.8} />
                        </div>
                        <h3>No events scheduled yet</h3>
                        <p>
                            Run <code>node seedEvents.js</code> in the server directory or create an event as an admin.
                        </p>
                    </div>
                ) : (
                    <div className="events-grid">
                        {events.map((ev, idx) => {
                            const full = ev.availableSeats <= 0;
                            const dateText = new Date(ev.date).toLocaleString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                            });

                            return (
                                <article
                                    className="ui-card event-card ui-stagger-item"
                                    style={{ "--stagger-index": Math.min(idx, 10) }}
                                    key={ev._id}
                                >
                                    <div className="event-card-top">
                                        <span className={`event-seat-pill${full ? " is-full" : " is-open"}`}>
                                            {full ? "Fully Booked" : `${ev.availableSeats} / ${ev.totalSeats} seats left`}
                                        </span>
                                    </div>

                                    <h2 className="event-card-title">{ev.title}</h2>
                                    <p className="event-card-desc">{ev.description}</p>

                                    <div className="event-card-meta">
                                        <span>
                                            <Calendar size={15} strokeWidth={2} aria-hidden="true" />
                                            <span>{dateText}</span>
                                        </span>
                                        <span>
                                            <MapPin size={15} strokeWidth={2} aria-hidden="true" />
                                            <span>{ev.location}</span>
                                        </span>
                                        <span>
                                            <Users size={15} strokeWidth={2} aria-hidden="true" />
                                            <span>Capacity: {ev.totalSeats}</span>
                                        </span>
                                    </div>

                                    <Link to={`/events/${ev._id}`} className="ui-btn ui-btn-primary event-card-cta">
                                        <span>{full ? "View Event" : "View & Register"}</span>
                                        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                                    </Link>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default EventsPage;
