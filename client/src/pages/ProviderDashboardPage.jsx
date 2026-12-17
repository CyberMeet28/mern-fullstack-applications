import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Settings, CheckCircle2, XCircle, Calendar } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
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

function ProviderDashboardPage() {
    const { showToast } = useToast();

    const [provider, setProvider] = useState(null);
    const [appointments, setAppointments] = useState([]);
    const [counts, setCounts] = useState({ today: 0, upcoming: 0, completed: 0, cancelled: 0 });
    const [statusFilter, setStatusFilter] = useState("All");
    const [dateFilter, setDateFilter] = useState("");
    const [loading, setLoading] = useState(true);
    const [notProvider, setNotProvider] = useState(false);

    const loadDashboard = useCallback(async () => {
        setLoading(true);
        try {
            const meRes = await api.get("/providers/me");
            setProvider(meRes.data);
            setNotProvider(false);

            const params = {};
            if (statusFilter !== "All") params.status = statusFilter;
            if (dateFilter) params.date = dateFilter;

            const apptRes = await api.get(`/providers/${meRes.data._id}/appointments`, { params });
            setAppointments(apptRes.data.appointments || []);
            setCounts(apptRes.data.counts || { today: 0, upcoming: 0, completed: 0, cancelled: 0 });
        } catch (err) {
            if (err.response?.status === 404) {
                setNotProvider(true);
            } else {
                showToast(err.response?.data?.message || "Failed to load provider dashboard", "error");
            }
        } finally {
            setLoading(false);
        }
    }, [statusFilter, dateFilter, showToast]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const handleAction = async (appointmentId, action) => {
        try {
            await api.patch(`/appointments/${appointmentId}`, { action });
            showToast(action === "complete" ? "Marked completed" : "Appointment cancelled", "success");
            await loadDashboard();
        } catch (err) {
            showToast(err.response?.data?.message || "Action failed", "error");
        }
    };

    return (
        <TaskLayout taskNumber="19" title="Provider Dashboard" navItems={APPT_NAV}>
            <div className="appt-workspace appt-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading provider dashboard...</span>
                    </div>
                ) : notProvider ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon">
                            <Calendar size={22} />
                        </div>
                        <h3>You are not registered as a service provider yet</h3>
                        <p>Set up your service details and working hours to receive bookings.</p>
                        <Link to="/appointments/provider/setup" className="ui-btn ui-btn-primary" style={{ marginTop: "12px" }}>
                            Register as a Service Provider
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="appt-toolbar" style={{ justifyContent: "space-between" }}>
                            <div>
                                <h2 style={{ margin: 0 }}>{provider.displayName}</h2>
                                <span className="ui-field-hint">
                                    {provider.service} · {provider.slotMinutes} min · {provider.timezone}
                                </span>
                            </div>
                            <Link to="/appointments/provider/setup" className="ui-btn ui-btn-secondary">
                                <Settings size={16} />
                                <span>Working Hours & Profile</span>
                            </Link>
                        </div>

                        <section className="appt-stats-grid" aria-label="Appointment summary counts">
                            <div className="appt-stat-card">
                                <span>Today</span>
                                <strong>{counts.today}</strong>
                            </div>
                            <div className="appt-stat-card">
                                <span>Upcoming</span>
                                <strong>{counts.upcoming}</strong>
                            </div>
                            <div className="appt-stat-card">
                                <span>Completed</span>
                                <strong>{counts.completed}</strong>
                            </div>
                            <div className="appt-stat-card">
                                <span>Cancelled</span>
                                <strong>{counts.cancelled}</strong>
                            </div>
                        </section>

                        <section className="appt-panel">
                            <div className="appt-toolbar" style={{ padding: 0, border: "none", marginBottom: "16px" }}>
                                <input
                                    type="date"
                                    className="ui-input"
                                    style={{ width: "auto" }}
                                    value={dateFilter}
                                    onChange={(e) => setDateFilter(e.target.value)}
                                />
                                <select
                                    className="ui-select"
                                    style={{ width: "auto" }}
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Booked">Booked</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                                {(dateFilter || statusFilter !== "All") && (
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-ghost ui-btn-sm"
                                        onClick={() => {
                                            setDateFilter("");
                                            setStatusFilter("All");
                                        }}
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>

                            {appointments.length === 0 ? (
                                <p style={{ color: "var(--ap-muted)", margin: 0 }}>No appointments match the current filter.</p>
                            ) : (
                                <div className="appt-table-wrap">
                                    <table className="appt-table">
                                        <thead>
                                            <tr>
                                                <th>Customer</th>
                                                <th>Date & Time</th>
                                                <th>Status</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {appointments.map(item => (
                                                <tr key={item._id}>
                                                    <td>
                                                        <strong>{item.customerId?.name || "Customer"}</strong>
                                                        <div style={{ fontSize: "12px", color: "var(--ap-muted)" }}>
                                                            {item.customerId?.email}
                                                        </div>
                                                    </td>
                                                    <td>{formatInZone(item.start, provider.timezone)}</td>
                                                    <td>
                                                        <span className={`appt-status-pill appt-status-${item.status.toLowerCase()}`}>
                                                            {item.status}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {item.status === "Booked" && (
                                                            <div style={{ display: "flex", gap: "8px" }}>
                                                                <button
                                                                    type="button"
                                                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                                                    onClick={() => handleAction(item._id, "complete")}
                                                                >
                                                                    <CheckCircle2 size={14} />
                                                                    <span>Complete</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="ui-btn ui-btn-danger ui-btn-sm"
                                                                    onClick={() => handleAction(item._id, "cancel")}
                                                                >
                                                                    <XCircle size={14} />
                                                                    <span>Cancel</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>
        </TaskLayout>
    );
}

export default ProviderDashboardPage;
