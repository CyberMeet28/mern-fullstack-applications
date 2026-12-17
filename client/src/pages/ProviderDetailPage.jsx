import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { Clock, MapPin, Globe, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/appointments.css";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const APPT_NAV = [
    { to: "/appointments", label: "Providers", end: true },
    { to: "/appointments/mine", label: "My Appointments" },
    { to: "/appointments/provider", label: "Provider Dashboard" }
];

const getTodayDateStr = () => new Date().toISOString().split("T")[0];

function ProviderDetailPage() {
    const { id } = useParams();
    const { showToast } = useToast();

    const [provider, setProvider] = useState(null);
    const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
    const [slots, setSlots] = useState([]);
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [notes, setNotes] = useState("");

    const [loadingProvider, setLoadingProvider] = useState(true);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [booking, setBooking] = useState(false);
    const [confirmed, setConfirmed] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        setLoadingProvider(true);
        api.get(`/providers/${id}`)
            .then(res => {
                if (active) setProvider(res.data);
            })
            .catch(err => {
                if (active) setError(err.response?.data?.message || "Provider not found");
            })
            .finally(() => {
                if (active) setLoadingProvider(false);
            });
        return () => {
            active = false;
        };
    }, [id]);

    const loadSlots = useCallback(async () => {
        if (!id || !selectedDate) return;
        setLoadingSlots(true);
        setSelectedSlot(null);
        try {
            const res = await api.get(`/providers/${id}/slots`, {
                params: { date: selectedDate }
            });
            setSlots(res.data.slots || []);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not load slots", "error");
            setSlots([]);
        } finally {
            setLoadingSlots(false);
        }
    }, [id, selectedDate, showToast]);

    useEffect(() => {
        loadSlots();
    }, [loadSlots]);

    const handleConfirmBooking = async () => {
        if (!selectedSlot) return;
        setBooking(true);
        try {
            const res = await api.post("/appointments", {
                providerId: id,
                start: selectedSlot.start,
                notes
            });

            setConfirmed({
                appointment: res.data.appointment,
                emailStatus: res.data.emailStatus,
                slotLabel: selectedSlot.label
            });
            setSelectedSlot(null);
            setNotes("");
            showToast("Appointment booked!", "success");
            await loadSlots();
        } catch (err) {
            const msg = err.response?.data?.message || "Booking failed";
            showToast(msg, "error");
            await loadSlots();
        } finally {
            setBooking(false);
        }
    };

    return (
        <TaskLayout taskNumber="19" title="Book Appointment" navItems={APPT_NAV}>
            <div className="appt-workspace appt-shell">
                {loadingProvider ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading provider...</span>
                    </div>
                ) : error || !provider ? (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} />
                        <span>{error || "Provider not found"}</span>
                    </div>
                ) : confirmed ? (
                    <section className="appt-panel ui-page-enter" aria-label="Booking confirmation">
                        <div className="ui-alert ui-alert-success" style={{ marginBottom: "16px" }}>
                            <CheckCircle2 size={20} />
                            <span>Your appointment is confirmed!</span>
                        </div>

                        <h2>Booking Summary</h2>
                        <div style={{ display: "grid", gap: "8px", marginBottom: "16px" }}>
                            <div><strong>Provider:</strong> {provider.displayName}</div>
                            <div><strong>Service:</strong> {provider.service}</div>
                            <div><strong>Date:</strong> {selectedDate}</div>
                            <div><strong>Time:</strong> {confirmed.slotLabel}</div>
                            <div><strong>Timezone:</strong> {provider.timezone}</div>
                            <div><strong>Duration:</strong> {provider.slotMinutes} minutes</div>
                            <div><strong>Booking Reference:</strong> <code>{confirmed.appointment._id}</code></div>
                        </div>

                        {confirmed.emailStatus && !confirmed.emailStatus.configured && (
                            <p className="ui-field-hint" style={{ marginBottom: "16px" }}>
                                Note: Email confirmation was not sent because SMTP is not configured on the server.
                            </p>
                        )}

                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            <Link to="/appointments/mine" className="ui-btn ui-btn-primary">
                                View My Appointments
                            </Link>
                            <button
                                type="button"
                                className="ui-btn ui-btn-secondary"
                                onClick={() => setConfirmed(null)}
                            >
                                Book Another Slot
                            </button>
                        </div>
                    </section>
                ) : (
                    <div className="appt-booking-grid">
                        <section className="appt-panel">
                            <span className="appt-service-badge">{provider.service}</span>
                            <h2 style={{ marginTop: "10px" }}>{provider.displayName}</h2>
                            <p className="appt-provider-desc">
                                {provider.description || "Professional consultation and scheduled services."}
                            </p>

                            <div className="appt-meta-list" style={{ margin: "14px 0" }}>
                                {provider.location && (
                                    <span className="appt-meta-item">
                                        <MapPin size={14} />
                                        <span>{provider.location}</span>
                                    </span>
                                )}
                                <span className="appt-meta-item">
                                    <Clock size={14} />
                                    <span>{provider.slotMinutes} min</span>
                                </span>
                                <span className="appt-meta-item">
                                    <Globe size={14} />
                                    <span>{provider.timezone}</span>
                                </span>
                            </div>

                            <h3 style={{ fontSize: "15px", margin: "18px 0 8px" }}>Weekly Working Hours</h3>
                            <div style={{ display: "grid", gap: "6px", fontSize: "13.5px" }}>
                                {provider.workingHours.map(day => (
                                    <div
                                        key={day.dayOfWeek}
                                        style={{ display: "flex", justifyContent: "space-between", color: day.isWorking ? "var(--ap-navy)" : "var(--ap-muted)" }}
                                    >
                                        <span>{DAY_NAMES[day.dayOfWeek]}</span>
                                        <span>
                                            {day.isWorking ? `${day.openTime} - ${day.closeTime}` : "Closed"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="appt-panel">
                            <h2>Select Date & Time Slot</h2>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="appt-date">Appointment Date</label>
                                <input
                                    id="appt-date"
                                    type="date"
                                    className="ui-input"
                                    min={getTodayDateStr()}
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                />
                            </div>

                            <div className="appt-slot-legend">
                                <span>Click an available slot ({provider.timezone})</span>
                            </div>

                            {loadingSlots ? (
                                <div className="ui-loading-box">
                                    <span className="ui-spinner ui-spinner-dark" />
                                    <span>Checking availability...</span>
                                </div>
                            ) : slots.length === 0 ? (
                                <p style={{ color: "var(--ap-muted)", marginTop: "16px" }}>
                                    No available slots on this date.
                                </p>
                            ) : (
                                <div className="appt-slots-grid">
                                    {slots.map(slot => {
                                        const isSelected = selectedSlot?.start === slot.start;
                                        const cls = [
                                            "appt-slot-btn",
                                            isSelected ? "is-selected" : "",
                                            slot.isBooked ? "is-booked" : "",
                                            slot.isPast && !slot.isBooked ? "is-past" : ""
                                        ].filter(Boolean).join(" ");

                                        return (
                                            <button
                                                key={slot.start}
                                                type="button"
                                                className={cls}
                                                disabled={!slot.available}
                                                onClick={() => setSelectedSlot(slot)}
                                            >
                                                {slot.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {selectedSlot && (
                                <div className="appt-confirm-box">
                                    <div>
                                        <strong>Selected:</strong> {selectedDate} at {selectedSlot.label} ({provider.timezone})
                                    </div>

                                    <div className="ui-field">
                                        <label className="ui-label" htmlFor="appt-notes">Notes (optional)</label>
                                        <input
                                            id="appt-notes"
                                            type="text"
                                            className="ui-input"
                                            placeholder="Reason for visit..."
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            maxLength={400}
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-primary"
                                        disabled={booking}
                                        onClick={handleConfirmBooking}
                                    >
                                        {booking ? "Confirming..." : "Confirm Appointment"}
                                    </button>
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default ProviderDetailPage;
