import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Save, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/appointments.css";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DEFAULT_SCHEDULE = DAY_NAMES.map((_, idx) => ({
    dayOfWeek: idx,
    isWorking: idx >= 1 && idx <= 5,
    openTime: "09:00",
    closeTime: "17:00",
    breaks: []
}));

const APPT_NAV = [
    { to: "/appointments", label: "Providers", end: true },
    { to: "/appointments/mine", label: "My Appointments" },
    { to: "/appointments/provider", label: "Provider Dashboard" }
];

function ProviderSetupPage() {
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [existingId, setExistingId] = useState(null);
    const [displayName, setDisplayName] = useState("");
    const [service, setService] = useState("");
    const [description, setDescription] = useState("");
    const [location, setLocation] = useState("");
    const [slotMinutes, setSlotMinutes] = useState(30);
    const [timezone, setTimezone] = useState("Asia/Kolkata");
    const [workingHours, setWorkingHours] = useState(DEFAULT_SCHEDULE);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        api.get("/providers/me")
            .then(res => {
                if (!active) return;
                const p = res.data;
                setExistingId(p._id);
                setDisplayName(p.displayName || "");
                setService(p.service || "");
                setDescription(p.description || "");
                setLocation(p.location || "");
                setSlotMinutes(p.slotMinutes || 30);
                setTimezone(p.timezone || "Asia/Kolkata");
                if (Array.isArray(p.workingHours) && p.workingHours.length === 7) {
                    setWorkingHours(p.workingHours);
                }
            })
            .catch(() => {
                // No existing provider profile yet
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const updateDay = (dayOfWeek, patch) => {
        setWorkingHours(prev =>
            prev.map(d => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d))
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSaving(true);

        const payload = {
            displayName: displayName.trim(),
            service: service.trim(),
            description: description.trim(),
            location: location.trim(),
            slotMinutes: Number(slotMinutes),
            timezone: timezone.trim(),
            workingHours
        };

        try {
            if (existingId) {
                await api.put(`/providers/${existingId}`, payload);
                showToast("Provider profile updated", "success");
            } else {
                await api.post("/providers", payload);
                showToast("Provider profile created", "success");
            }
            navigate("/appointments/provider");
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to save provider profile";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    return (
        <TaskLayout taskNumber="19" title="Provider Setup" navItems={APPT_NAV}>
            <div className="appt-workspace appt-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading profile...</span>
                    </div>
                ) : (
                    <form className="appt-panel" onSubmit={handleSubmit} style={{ display: "grid", gap: "16px" }}>
                        <h2>{existingId ? "Update Provider Profile" : "Register as a Service Provider"}</h2>

                        {error && (
                            <div className="ui-alert ui-alert-error" role="alert">
                                <AlertCircle size={18} />
                                <span>{error}</span>
                            </div>
                        )}

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="prov-name">Display Name *</label>
                                <input
                                    id="prov-name"
                                    type="text"
                                    className="ui-input"
                                    placeholder="e.g. City Dental Clinic"
                                    value={displayName}
                                    onChange={(e) => setDisplayName(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="prov-service">Service Category *</label>
                                <input
                                    id="prov-service"
                                    type="text"
                                    className="ui-input"
                                    placeholder="e.g. Dental Care, Consulting"
                                    value={service}
                                    onChange={(e) => setService(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="prov-location">Location</label>
                                <input
                                    id="prov-location"
                                    type="text"
                                    className="ui-input"
                                    placeholder="e.g. Ahmedabad / Online"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="prov-slot">Slot Duration (min) *</label>
                                <input
                                    id="prov-slot"
                                    type="number"
                                    min="5"
                                    max="240"
                                    className="ui-input"
                                    value={slotMinutes}
                                    onChange={(e) => setSlotMinutes(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="prov-tz">Timezone (IANA) *</label>
                                <input
                                    id="prov-tz"
                                    type="text"
                                    className="ui-input"
                                    value={timezone}
                                    onChange={(e) => setTimezone(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="prov-desc">Description</label>
                            <textarea
                                id="prov-desc"
                                className="ui-textarea"
                                placeholder="Describe your service..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                        </div>

                        <div>
                            <h3 style={{ margin: "0 0 8px", fontSize: "16px" }}>Weekly Working Hours</h3>
                            {workingHours.map(day => (
                                <div key={day.dayOfWeek} className="appt-day-row">
                                    <strong>{DAY_NAMES[day.dayOfWeek]}</strong>

                                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                        <input
                                            type="checkbox"
                                            checked={day.isWorking}
                                            onChange={(e) => updateDay(day.dayOfWeek, { isWorking: e.target.checked })}
                                        />
                                        <span>Open</span>
                                    </label>

                                    {day.isWorking ? (
                                        <div className="appt-day-times">
                                            <input
                                                type="time"
                                                className="ui-input"
                                                style={{ width: "auto" }}
                                                value={day.openTime}
                                                onChange={(e) => updateDay(day.dayOfWeek, { openTime: e.target.value })}
                                            />
                                            <span>to</span>
                                            <input
                                                type="time"
                                                className="ui-input"
                                                style={{ width: "auto" }}
                                                value={day.closeTime}
                                                onChange={(e) => updateDay(day.dayOfWeek, { closeTime: e.target.value })}
                                            />
                                        </div>
                                    ) : (
                                        <span style={{ color: "var(--ap-muted)", fontSize: "13.5px" }}>Closed</span>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div>
                            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                                <Save size={16} />
                                <span>{saving ? "Saving..." : existingId ? "Update Provider Profile" : "Save Provider Profile"}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </TaskLayout>
    );
}

export default ProviderSetupPage;
