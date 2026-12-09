import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, LogOut, ShieldCheck, CheckCircle2 } from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import TaskLayout from "../components/ui/TaskLayout";
import "../styles/home.css";

function AuthSystemPage() {
    const { user, token, logout, refreshUser } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [checking, setChecking] = useState(false);
    const [lastCheck, setLastCheck] = useState(null);

    const handleVerifyMe = async () => {
        setChecking(true);
        const start = performance.now();
        try {
            const res = await api.get("/auth/me");
            const elapsed = Math.round(performance.now() - start);
            await refreshUser();
            setLastCheck({
                status: res.status,
                elapsedMs: elapsed,
                payload: res.data
            });
            showToast("Protected route /api/auth/me verified (200 OK)", "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Verification failed", "error");
        } finally {
            setChecking(false);
        }
    };

    const handleSwitchAccount = () => {
        logout();
        showToast("Signed out. You can sign in or register another account.", "info");
        navigate("/login");
    };

    return (
        <TaskLayout
            taskNumber="02"
            title="User Authentication System"
            subtitle="Inspect your active JWT session, verify protected backend endpoints without signing out, or switch accounts."
        >
            <div className="auth-demo-grid">
                <section className="ui-card auth-demo-card">
                    <h2>Active Session Details</h2>
                    <p className="ui-field-hint">
                        Authenticated via Bearer JWT stored in localStorage and verified against MongoDB.
                    </p>

                    {user && (
                        <div className="auth-demo-kv">
                            <div className="auth-demo-row">
                                <span>User ID</span>
                                <strong>{user._id || user.id}</strong>
                            </div>
                            <div className="auth-demo-row">
                                <span>Name</span>
                                <strong>{user.name}</strong>
                            </div>
                            <div className="auth-demo-row">
                                <span>Email</span>
                                <strong>{user.email}</strong>
                            </div>
                            <div className="auth-demo-row">
                                <span>Role</span>
                                <strong>{user.role || "user"}</strong>
                            </div>
                            <div className="auth-demo-row">
                                <span>JWT Present</span>
                                <strong>{token ? "Yes (Bearer token)" : "No"}</strong>
                            </div>
                        </div>
                    )}

                    <div className="auth-demo-actions">
                        <button
                            type="button"
                            className="ui-btn ui-btn-primary"
                            onClick={handleVerifyMe}
                            disabled={checking}
                        >
                            {checking ? (
                                <>
                                    <span className="ui-spinner" aria-hidden="true" />
                                    <span>Verifying...</span>
                                </>
                            ) : (
                                <>
                                    <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Test GET /api/auth/me</span>
                                </>
                            )}
                        </button>

                        <button
                            type="button"
                            className="ui-btn ui-btn-secondary"
                            onClick={handleSwitchAccount}
                        >
                            <LogOut size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Sign Out / Switch Account</span>
                        </button>
                    </div>
                </section>

                <section className="ui-card auth-demo-card">
                    <h2>Protected Route & Role Check</h2>
                    <div className="ui-alert ui-alert-info" style={{ marginBottom: "14px" }}>
                        <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
                        <span>
                            {user?.role === "admin"
                                ? "This account has admin privileges for Student Management and Admin Products."
                                : "This account has standard user permissions. Admin actions return HTTP 403."}
                        </span>
                    </div>

                    {lastCheck ? (
                        <div>
                            <div className="ui-alert ui-alert-success">
                                <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
                                <span>
                                    HTTP {lastCheck.status} OK in {lastCheck.elapsedMs} ms
                                </span>
                            </div>
                            <pre className="auth-demo-pre">
                                {JSON.stringify(lastCheck.payload, null, 2)}
                            </pre>
                        </div>
                    ) : (
                        <p className="ui-field-hint">
                            Click <strong>Test GET /api/auth/me</strong> to verify your token live against the backend auth middleware.
                        </p>
                    )}
                </section>
            </div>
        </TaskLayout>
    );
}

export default AuthSystemPage;
