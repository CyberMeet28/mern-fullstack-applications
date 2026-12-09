import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight } from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AuthLayout from "../components/AuthLayout";
import "../styles/auth.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Login() {
    const { isAuthenticated, loading: authLoading, loginUser } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [touched, setTouched] = useState({ email: false, password: false });
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (!authLoading && isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    const validate = (nextEmail, nextPassword) => {
        const errors = {};
        const trimmedEmail = nextEmail.trim();
        if (!trimmedEmail) {
            errors.email = "Email address is required.";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            errors.email = "Enter a valid email address.";
        }

        if (!nextPassword) {
            errors.password = "Password is required.";
        }
        return errors;
    };

    const handleBlur = (field) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        const nextErrors = validate(email, password);
        setFieldErrors(prev => ({ ...prev, [field]: nextErrors[field] }));
    };

    const handleEmailChange = (val) => {
        setEmail(val);
        setServerError("");
        if (touched.email || fieldErrors.email) {
            const nextErrors = validate(val, password);
            setFieldErrors(prev => ({ ...prev, email: nextErrors.email }));
        }
    };

    const handlePasswordChange = (val) => {
        setPassword(val);
        setServerError("");
        if (touched.password || fieldErrors.password) {
            const nextErrors = validate(email, val);
            setFieldErrors(prev => ({ ...prev, password: nextErrors.password }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        setTouched({ email: true, password: true });

        const errors = validate(email, password);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            return;
        }

        setSubmitting(true);
        try {
            const res = await api.post("/auth/login", {
                email: email.trim(),
                password
            });

            loginUser(res.data.token, res.data.user);
            showToast(`Welcome back, ${res.data.user?.name || "User"}`, "success");
            navigate("/", { replace: true });
        } catch (err) {
            setServerError(err.response?.data?.message || "Unable to sign in. Check your credentials.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthLayout mode="login">
            <h2 className="auth-heading">Welcome back</h2>
            <p className="auth-subheading">Sign in with your account credentials to open the task hub.</p>

            <form className="auth-form-fields" onSubmit={handleSubmit} noValidate>
                {serverError && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{serverError}</span>
                    </div>
                )}

                <div className="ui-field">
                    <label className="ui-label" htmlFor="login-email">
                        Email Address <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">
                            <Mail size={17} strokeWidth={1.85} />
                        </span>
                        <input
                            id="login-email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            className={`ui-input auth-input-padded${fieldErrors.email ? " is-invalid" : ""}`}
                            value={email}
                            onChange={(e) => handleEmailChange(e.target.value)}
                            onBlur={() => handleBlur("email")}
                            aria-invalid={Boolean(fieldErrors.email)}
                            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                        />
                    </div>
                    {fieldErrors.email && (
                        <p id="login-email-error" className="ui-field-error" role="alert">
                            {fieldErrors.email}
                        </p>
                    )}
                </div>

                <div className="ui-field">
                    <label className="ui-label" htmlFor="login-password">
                        Password <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">
                            <Lock size={17} strokeWidth={1.85} />
                        </span>
                        <input
                            id="login-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            className={`ui-input auth-input-padded auth-input-password${fieldErrors.password ? " is-invalid" : ""}`}
                            value={password}
                            onChange={(e) => handlePasswordChange(e.target.value)}
                            onBlur={() => handleBlur("password")}
                            aria-invalid={Boolean(fieldErrors.password)}
                            aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                        />
                        <button
                            type="button"
                            className="auth-toggle-pw"
                            onClick={() => setShowPassword(prev => !prev)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            aria-pressed={showPassword}
                        >
                            {showPassword ? (
                                <EyeOff size={17} strokeWidth={1.85} aria-hidden="true" />
                            ) : (
                                <Eye size={17} strokeWidth={1.85} aria-hidden="true" />
                            )}
                        </button>
                    </div>
                    {fieldErrors.password && (
                        <p id="login-password-error" className="ui-field-error" role="alert">
                            {fieldErrors.password}
                        </p>
                    )}
                </div>

                <button
                    type="submit"
                    className="ui-btn ui-btn-primary auth-submit-btn"
                    disabled={submitting}
                >
                    {submitting ? (
                        <>
                            <span className="ui-spinner" aria-hidden="true" />
                            <span>Signing in...</span>
                        </>
                    ) : (
                        <>
                            <span>Sign In</span>
                            <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                        </>
                    )}
                </button>
            </form>

            <p className="auth-switch-note">
                New here? <Link to="/register">Create an account</Link>
            </p>
        </AuthLayout>
    );
}

export default Login;
