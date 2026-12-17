import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, MapPin, Clock, Calendar, UserPlus, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import "../styles/appointments.css";

const APPT_NAV = [
    { to: "/appointments", label: "Providers", end: true },
    { to: "/appointments/mine", label: "My Appointments" },
    { to: "/appointments/provider", label: "Provider Dashboard" }
];

function ProvidersPage() {
    const [providers, setProviders] = useState([]);
    const [search, setSearch] = useState("");
    const [serviceFilter, setServiceFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadProviders = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const res = await api.get("/providers", {
                params: {
                    search: search.trim(),
                    service: serviceFilter
                }
            });
            setProviders(res.data);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load providers");
        } finally {
            setLoading(false);
        }
    }, [search, serviceFilter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadProviders();
        }, 200);
        return () => clearTimeout(timer);
    }, [loadProviders]);

    const services = ["All", ...new Set(providers.map(p => p.service))];

    return (
        <TaskLayout
            taskNumber="19"
            title="Appointment Booking"
            subtitle="Find a service provider, check real-time slot availability, and book your appointment."
            navItems={APPT_NAV}
        >
            <div className="appt-workspace appt-shell">
                <section className="appt-toolbar" aria-label="Search providers">
                    <div className="appt-search-input">
                        <input
                            type="text"
                            className="ui-input"
                            placeholder="Search by provider name, service, or location..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <select
                        className="ui-select"
                        aria-label="Filter by service"
                        value={serviceFilter}
                        onChange={(e) => setServiceFilter(e.target.value)}
                        style={{ width: "auto", minWidth: "170px" }}
                    >
                        {services.map(srv => (
                            <option key={srv} value={srv}>
                                {srv === "All" ? "All Services" : srv}
                            </option>
                        ))}
                    </select>

                    <Link to="/appointments/provider/setup" className="ui-btn ui-btn-secondary">
                        <UserPlus size={16} aria-hidden="true" />
                        <span>Provider Setup</span>
                    </Link>
                </section>

                {error && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading service providers...</span>
                    </div>
                ) : providers.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <Calendar size={22} strokeWidth={1.8} />
                        </div>
                        <h3>No service providers available</h3>
                        <p>Register as a service provider to start accepting appointments.</p>
                        <Link
                            to="/appointments/provider/setup"
                            className="ui-btn ui-btn-primary"
                            style={{ marginTop: "12px" }}
                        >
                            <UserPlus size={16} aria-hidden="true" />
                            <span>Register as a Service Provider</span>
                        </Link>
                    </div>
                ) : (
                    <div className="appt-provider-grid">
                        {providers.map((provider, idx) => (
                            <article
                                key={provider._id}
                                className="appt-provider-card"
                                style={{ "--stagger-index": idx }}
                            >
                                <span className="appt-service-badge">{provider.service}</span>
                                <h2 className="appt-provider-name">{provider.displayName}</h2>
                                <p className="appt-provider-desc">
                                    {provider.description || "Available for scheduled appointments."}
                                </p>

                                <div className="appt-meta-list">
                                    {provider.location && (
                                        <span className="appt-meta-item">
                                            <MapPin size={14} aria-hidden="true" />
                                            <span>{provider.location}</span>
                                        </span>
                                    )}
                                    <span className="appt-meta-item">
                                        <Clock size={14} aria-hidden="true" />
                                        <span>{provider.slotMinutes} min</span>
                                    </span>
                                </div>

                                <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                                    <Link
                                        to={`/appointments/providers/${provider._id}`}
                                        className="ui-btn ui-btn-primary"
                                        style={{ width: "100%" }}
                                    >
                                        <Search size={15} aria-hidden="true" />
                                        <span>View Availability</span>
                                    </Link>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default ProvidersPage;
