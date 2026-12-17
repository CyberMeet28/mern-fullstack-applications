import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, RefreshCw, XCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/appointments.css";

const APPT_NAV = [
    { to: "/appointments", label: "Providers", end: true },
    { to: "/appointments/mine", label: "My Appointments" },
    { to: "/appointments/provider", label: "Provider Dashboard" }
];

const formatInZone = (date, timeZone) => {
    try {
        return new Intl.DateTimeFormat("en-IN", {
            timeZone,
            dateStyle: "medium",
            timeStyle: "short"
        }).format(new Date(date));
    } catch {
        return new Date(date).toLocaleString();
    }
};

function MyAppointmentsPage() {
    const { showToast } = useToast();

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);

    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    const [rescheduleTarget, setRescheduleTarget] = useState(null);
    const [rescheduleDate, setRescheduleDate] = useState(() => new Date().toISOString().split("T")[0]);
    const [slots, setSlots] = useState([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [rescheduling, setRescheduling] = useState(false);

    const loadMine = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get("/appointments/mine");
            setAppointments(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load appointments", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadMine();
    }, [loadMine]);

    const loadRescheduleSlots = useCallback(async () => {
        if (!rescheduleTarget?.providerId?._id || !rescheduleDate) return;
        setLoadingSlots(true);
        setSelectedSlot(null);
        try {
            const res = await api.get(`/providers/${rescheduleTarget.providerId._id}/slots`, {
                params: { date: rescheduleDate }
            });
            setSlots(res.data.slots || []);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not load slots", "error");
            setSlots([]);
        } finally {
            setLoadingSlots(false);
        }
    }, [rescheduleTarget, rescheduleDate, showToast]);

    useEffect(() => {
        loadRescheduleSlots();
    }, [loadRescheduleSlots]);

    const handleConfirmCancel = async () => {
        if (!cancelTarget) return;
        setCancelling(true);
        try {
            await api.patch(`/appointments/${cancelTarget._id}`, { action: "cancel" });
            showToast("Appointment cancelled", "info");
            setCancelTarget(null);
            await loadMine();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not cancel appointment", "error");
        } finally {
            setCancelling(false);
        }
    };

    const handleConfirmReschedule = async () => {
        if (!rescheduleTarget || !selectedSlot) return;
        setRescheduling(true);
        try {
            await api.patch(`/appointments/${rescheduleTarget._id}`, {
                action: "reschedule",
                start: selectedSlot.start
            });
            showToast("Appointment rescheduled!", "success");
            setRescheduleTarget(null);
            setSelectedSlot(null);
            await loadMine();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not reschedule", "error");
            await loadRescheduleSlots();
        } finally {
            setRescheduling(false);
        }
    };

    const upcoming = appointments.filter(a => a.status === "Booked");
    const completed = appointments.filter(a => a.status === "Completed");
    const cancelled = appointments.filter(a => a.status === "Cancelled");

    const renderGroup = (title, list, allowActions = false) => (
        <section className="appt-panel">
            <h2>{title} ({list.length})</h2>
            {list.length === 0 ? (
                <p style={{ color: "var(--ap-muted)", margin: 0 }}>No appointments in this category.</p>
            ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                    {list.map(item => {
                        const tz = item.providerId?.timezone || "Asia/Kolkata";
                        return (
                            <div
                                key={item._id}
                                style={{
                                    border: "1px solid var(--ap-border)",
                                    borderRadius: "8px",
                                    padding: "14px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "12px"
                                }}
                            >
                                <div>
                                    <strong>{item.providerId?.displayName || "Provider"}</strong>
                                    <span style={{ marginLeft: "8px" }} className="appt-service-badge">
                                        {item.providerId?.service}
                                    </span>
                                    <div style={{ fontSize: "13.5px", color: "var(--ap-slate)", marginTop: "6px" }}>
                                        <Clock size={13} style={{ verticalAlign: "middle", marginRight: "5px" }} />
                                        {formatInZone(item.start, tz)} ({tz})
                                    </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                    <span className={`appt-status-pill appt-status-${item.status.toLowerCase()}`}>
                                        {item.status}
                                    </span>

                                    {allowActions && (
                                        <>
                                            <button
                                                type="button"
                                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                                onClick={() => {
                                                    setRescheduleTarget(item);
                                                    setRescheduleDate(new Date(item.start).toISOString().split("T")[0]);
                                                }}
                                            >
                                                <RefreshCw size={14} />
                                                <span>Reschedule</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="ui-btn ui-btn-danger ui-btn-sm"
                                                onClick={() => setCancelTarget(item)}
                                            >
                                                <XCircle size={14} />
                                                <span>Cancel</span>
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );

    return (
        <TaskLayout taskNumber="19" title="My Appointments" navItems={APPT_NAV}>
            <div className="appt-workspace appt-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading your appointments...</span>
                    </div>
                ) : appointments.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon">
                            <Calendar size={22} />
                        </div>
                        <h3>No appointments booked yet</h3>
                        <Link to="/appointments" className="ui-btn ui-btn-primary" style={{ marginTop: "12px" }}>
                            Browse Providers
                        </Link>
                    </div>
                ) : (
                    <>
                        {rescheduleTarget && (
                            <section className="appt-panel ui-page-enter" style={{ borderColor: "var(--ap-teal)" }}>
                                <h2>Reschedule Appointment</h2>
                                <p className="ui-field-hint" style={{ marginBottom: "12px" }}>
                                    Current: <strong>{rescheduleTarget.providerId?.displayName}</strong> on{" "}
                                    {formatInZone(rescheduleTarget.start, rescheduleTarget.providerId?.timezone || "Asia/Kolkata")}
                                </p>

                                <div className="ui-field" style={{ maxWidth: "260px" }}>
                                    <label className="ui-label" htmlFor="reschedule-date">New Date</label>
                                    <input
                                        id="reschedule-date"
                                        type="date"
                                        className="ui-input"
                                        min={new Date().toISOString().split("T")[0]}
                                        value={rescheduleDate}
                                        onChange={(e) => setRescheduleDate(e.target.value)}
                                    />
                                </div>

                                {loadingSlots ? (
                                    <p>Loading slots...</p>
                                ) : (
                                    <div className="appt-slots-grid">
                                        {slots.map(slot => (
                                            <button
                                                key={slot.start}
                                                type="button"
                                                className={`appt-slot-btn${selectedSlot?.start === slot.start ? " is-selected" : ""}${slot.isBooked ? " is-booked" : ""}`}
                                                disabled={!slot.available}
                                                onClick={() => setSelectedSlot(slot)}
                                            >
                                                {slot.label}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-primary"
                                        disabled={!selectedSlot || rescheduling}
                                        onClick={handleConfirmReschedule}
                                    >
                                        {rescheduling ? "Rescheduling..." : "Confirm Reschedule"}
                                    </button>
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-secondary"
                                        onClick={() => setRescheduleTarget(null)}
                                    >
                                        Close
                                    </button>
                                </div>
                            </section>
                        )}

                        {renderGroup("Upcoming", upcoming, true)}
                        {renderGroup("Completed", completed, false)}
                        {renderGroup("Cancelled", cancelled, false)}
                    </>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(cancelTarget)}
                title="Cancel Appointment?"
                message="Are you sure you want to cancel this appointment? The time slot will be released."
                confirmLabel="Cancel Appointment"
                loading={cancelling}
                onConfirm={handleConfirmCancel}
                onCancel={() => setCancelTarget(null)}
            />
        </TaskLayout>
    );
}

export default MyAppointmentsPage;
