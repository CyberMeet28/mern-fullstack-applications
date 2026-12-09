import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { User, Mail, Lock, Eye, EyeOff, AlertCircle, UserPlus } from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AuthLayout from "../components/AuthLayout";
import "../styles/auth.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Register() {
    const { isAuthenticated, loading: authLoading } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [touched, setTouched] = useState({ name: false, email: false, password: false });
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (!authLoading && isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    const validate = (nextName, nextEmail, nextPassword) => {
        const errors = {};
        if (!nextName.trim()) {
            errors.name = "Full name is required.";
        } else if (nextName.trim().length < 2) {
            errors.name = "Name must be at least 2 characters.";
        }

        const trimmedEmail = nextEmail.trim();
        if (!trimmedEmail) {
            errors.email = "Email address is required.";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            errors.email = "Enter a valid email address.";
        }

        if (!nextPassword) {
            errors.password = "Password is required.";
        } else if (nextPassword.length < 6) {
            errors.password = "Password must be at least 6 characters.";
        }

        return errors;
    };

    const handleBlur = (field) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        const nextErrors = validate(name, email, password);
        setFieldErrors(prev => ({ ...prev, [field]: nextErrors[field] }));
    };

    const handleNameChange = (val) => {
        setName(val);
        setServerError("");
        if (touched.name || fieldErrors.name) {
            const nextErrors = validate(val, email, password);
            setFieldErrors(prev => ({ ...prev, name: nextErrors.name }));
        }
    };

    const handleEmailChange = (val) => {
        setEmail(val);
        setServerError("");
        if (touched.email || fieldErrors.email) {
            const nextErrors = validate(name, val, password);
            setFieldErrors(prev => ({ ...prev, email: nextErrors.email }));
        }
    };

    const handlePasswordChange = (val) => {
        setPassword(val);
        setServerError("");
        if (touched.password || fieldErrors.password) {
            const nextErrors = validate(name, email, val);
            setFieldErrors(prev => ({ ...prev, password: nextErrors.password }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        setTouched({ name: true, email: true, password: true });

        const errors = validate(name, email, password);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            return;
        }

        setSubmitting(true);
        try {
            await api.post("/auth/register", {
                name: name.trim(),
                email: email.trim(),
                password
            });

            showToast("Account created! Please sign in.", "success");
            navigate("/login");
        } catch (err) {
            setServerError(err.response?.data?.message || "Registration failed. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthLayout mode="register">
            <h2 className="auth-heading">Create your account</h2>
            <p className="auth-subheading">Register a user account to explore all 15 MERN practical modules.</p>

            <form className="auth-form-fields" onSubmit={handleSubmit} noValidate>
                {serverError && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{serverError}</span>
                    </div>
                )}

                <div className="ui-field">
                    <label className="ui-label" htmlFor="register-name">
                        Full Name <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">
                            <User size={17} strokeWidth={1.85} />
                        </span>
                        <input
                            id="register-name"
                            type="text"
                            autoComplete="name"
                            placeholder="Aarav Mehta"
                            className={`ui-input auth-input-padded${fieldErrors.name ? " is-invalid" : ""}`}
                            value={name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            onBlur={() => handleBlur("name")}
                            aria-invalid={Boolean(fieldErrors.name)}
                            aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
                        />
                    </div>
                    {fieldErrors.name && (
                        <p id="register-name-error" className="ui-field-error" role="alert">
                            {fieldErrors.name}
                        </p>
                    )}
                </div>

                <div className="ui-field">
                    <label className="ui-label" htmlFor="register-email">
                        Email Address <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">
                            <Mail size={17} strokeWidth={1.85} />
                        </span>
                        <input
                            id="register-email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            className={`ui-input auth-input-padded${fieldErrors.email ? " is-invalid" : ""}`}
                            value={email}
                            onChange={(e) => handleEmailChange(e.target.value)}
                            onBlur={() => handleBlur("email")}
                            aria-invalid={Boolean(fieldErrors.email)}
                            aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                        />
                    </div>
                    {fieldErrors.email && (
                        <p id="register-email-error" className="ui-field-error" role="alert">
                            {fieldErrors.email}
                        </p>
                    )}
                </div>

                <div className="ui-field">
                    <label className="ui-label" htmlFor="register-password">
                        Password <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">
                            <Lock size={17} strokeWidth={1.85} />
                        </span>
                        <input
                            id="register-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            placeholder="At least 6 characters"
                            className={`ui-input auth-input-padded auth-input-password${fieldErrors.password ? " is-invalid" : ""}`}
                            value={password}
                            onChange={(e) => handlePasswordChange(e.target.value)}
                            onBlur={() => handleBlur("password")}
                            aria-invalid={Boolean(fieldErrors.password)}
                            aria-describedby={fieldErrors.password ? "register-password-error" : "register-password-hint"}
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
                    {fieldErrors.password ? (
                        <p id="register-password-error" className="ui-field-error" role="alert">
                            {fieldErrors.password}
                        </p>
                    ) : (
                        <p id="register-password-hint" className="ui-field-hint">
                            Stored securely as a bcrypt hash on the server.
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
                            <span>Creating account...</span>
                        </>
                    ) : (
                        <>
                            <UserPlus size={17} strokeWidth={2} aria-hidden="true" />
                            <span>Create Account</span>
                        </>
                    )}
                </button>
            </form>

            <p className="auth-switch-note">
                Already registered? <Link to="/login">Sign in</Link>
            </p>
        </AuthLayout>
    );
}

export default Register;
