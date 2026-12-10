import { useState, useEffect, useRef } from "react";
import {
    User as UserIcon,
    Camera,
    Upload,
    Save,
    KeyRound,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
    ShieldCheck
} from "lucide-react";
import api, { SERVER_URL } from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/profile.css";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ProfilePage() {
    const { updateUser } = useAuth();
    const { showToast } = useToast();
    const fileInputRef = useRef(null);

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        location: "",
        bio: ""
    });
    const [profileErrors, setProfileErrors] = useState({});
    const [profileServerError, setProfileServerError] = useState("");
    const [profileSuccess, setProfileSuccess] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);

    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [uploadSuccess, setUploadSuccess] = useState("");
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    const [pwForm, setPwForm] = useState({
        oldPassword: "",
        newPassword: "",
        confirmPassword: ""
    });
    const [showOldPw, setShowOldPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const [pwErrors, setPwErrors] = useState({});
    const [pwServerError, setPwServerError] = useState("");
    const [pwSuccess, setPwSuccess] = useState("");
    const [savingPw, setSavingPw] = useState(false);

    useEffect(() => {
        let active = true;
        api.get("/profile")
            .then(res => {
                if (!active) return;
                setProfile(res.data);
                setForm({
                    name: res.data.name || "",
                    email: res.data.email || "",
                    phone: res.data.phone || "",
                    location: res.data.location || "",
                    bio: res.data.bio || ""
                });
            })
            .catch(err => {
                if (!active) return;
                setLoadError(err.response?.data?.message || "Failed to load profile");
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        setUploadError("");
        setUploadSuccess("");

        if (!file) {
            setSelectedFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl("");
            return;
        }

        const ext = file.name.toLowerCase().split(".").pop();
        if (!ALLOWED_MIME_TYPES.includes(file.type) || !["jpg", "jpeg", "png"].includes(ext)) {
            setSelectedFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl("");
            setUploadError("Only JPG, JPEG, and PNG images are allowed.");
            return;
        }

        if (file.size > MAX_AVATAR_BYTES) {
            setSelectedFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl("");
            setUploadError("Image size must be 2 MB or less.");
            return;
        }

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handleUploadAvatar = async (e) => {
        e.preventDefault();
        setUploadError("");
        setUploadSuccess("");

        if (!selectedFile) {
            setUploadError("Please select a valid JPG or PNG image first.");
            return;
        }

        const formData = new FormData();
        formData.append("avatar", selectedFile);

        setUploadingAvatar(true);
        try {
            const res = await api.post("/profile/avatar", formData);
            const updatedProfile = res.data.user;
            setProfile(updatedProfile);
            updateUser(updatedProfile);
            setSelectedFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl("");
            if (fileInputRef.current) fileInputRef.current.value = "";
            setUploadSuccess("Profile photo updated successfully.");
            showToast("Profile photo uploaded", "success");
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to upload photo";
            setUploadError(msg);
            showToast(msg, "error");
        } finally {
            setUploadingAvatar(false);
        }
    };

    const validateProfileForm = () => {
        const next = {};
        if (!form.name.trim()) {
            next.name = "Full name is required.";
        } else if (form.name.trim().length < 2) {
            next.name = "Name must be at least 2 characters.";
        }

        if (!form.email.trim()) {
            next.email = "Email is required.";
        } else if (!EMAIL_REGEX.test(form.email.trim())) {
            next.email = "Enter a valid email address.";
        }

        if (form.bio.trim().length > 400) {
            next.bio = "Bio cannot exceed 400 characters.";
        }

        setProfileErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setProfileServerError("");
        setProfileSuccess("");
        if (!validateProfileForm()) return;

        setSavingProfile(true);
        try {
            const res = await api.put("/profile", {
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                location: form.location.trim(),
                bio: form.bio.trim()
            });
            setProfile(res.data);
            updateUser(res.data);
            setProfileSuccess("Profile details saved.");
            showToast("Profile updated successfully", "success");
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to update profile";
            setProfileServerError(msg);
            showToast(msg, "error");
        } finally {
            setSavingProfile(false);
        }
    };

    const validatePasswordForm = () => {
        const next = {};
        if (!pwForm.oldPassword) {
            next.oldPassword = "Current password is required.";
        }
        if (!pwForm.newPassword) {
            next.newPassword = "New password is required.";
        } else if (pwForm.newPassword.length < 6) {
            next.newPassword = "New password must be at least 6 characters.";
        }
        if (!pwForm.confirmPassword) {
            next.confirmPassword = "Please confirm your new password.";
        } else if (pwForm.newPassword !== pwForm.confirmPassword) {
            next.confirmPassword = "Passwords do not match.";
        }
        setPwErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setPwServerError("");
        setPwSuccess("");
        if (!validatePasswordForm()) return;

        setSavingPw(true);
        try {
            const res = await api.put("/profile/password", {
                oldPassword: pwForm.oldPassword,
                newPassword: pwForm.newPassword
            });
            setPwForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
            setPwErrors({});
            setPwSuccess(res.data.message || "Password changed successfully.");
            showToast("Password changed successfully", "success");
        } catch (err) {
            const msg = err.response?.data?.message || "Could not change password";
            setPwServerError(msg);
            showToast(msg, "error");
        } finally {
            setSavingPw(false);
        }
    };

    const currentAvatarSrc = previewUrl || (profile?.avatar ? `${SERVER_URL}${profile.avatar}` : "");

    return (
        <TaskLayout
            taskNumber="08"
            title="User Profile"
            subtitle="Manage your personal account details, upload a JPG/PNG avatar (max 2 MB), and change your password after verifying your current credentials."
        >
            {loading ? (
                <div className="ui-loading-box">
                    <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                    <span>Loading profile...</span>
                </div>
            ) : loadError ? (
                <div className="ui-alert ui-alert-error" role="alert">
                    <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                    <span>{loadError}</span>
                </div>
            ) : (
                <div className="profile-grid">
                    {/* Left Column: Avatar & Summary */}
                    <section className="ui-card profile-avatar-card">
                        <div className="profile-avatar-header">
                            <div className="profile-avatar-frame">
                                {currentAvatarSrc ? (
                                    <img
                                        src={currentAvatarSrc}
                                        alt={`${profile.name} avatar`}
                                        className="profile-avatar-img"
                                    />
                                ) : (
                                    <div className="profile-avatar-fallback" aria-hidden="true">
                                        <UserIcon size={36} strokeWidth={1.6} />
                                    </div>
                                )}
                            </div>
                            <div className="profile-identity">
                                <h2>{profile.name}</h2>
                                <p>{profile.email}</p>
                                <span className="profile-role-pill">
                                    <ShieldCheck size={13} strokeWidth={2} aria-hidden="true" />
                                    <span>Role: {profile.role}</span>
                                </span>
                            </div>
                        </div>

                        <form className="profile-upload-form" onSubmit={handleUploadAvatar}>
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="profile-avatar-input">
                                    Profile Photo (JPG or PNG, max 2 MB)
                                </label>
                                <input
                                    ref={fileInputRef}
                                    id="profile-avatar-input"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                                    className="profile-file-input"
                                    onChange={handleFileSelect}
                                />
                                <p className="ui-field-hint">
                                    Validated both on client and via Multer on the server.
                                </p>
                            </div>

                            {uploadError && (
                                <div className="ui-alert ui-alert-error" role="alert">
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{uploadError}</span>
                                </div>
                            )}

                            {uploadSuccess && (
                                <div className="ui-alert ui-alert-success" role="status">
                                    <CheckCircle2 size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{uploadSuccess}</span>
                                </div>
                            )}

                            <div className="profile-upload-actions">
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <Camera size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Choose Photo</span>
                                </button>
                                <button
                                    type="submit"
                                    className="ui-btn ui-btn-primary"
                                    disabled={uploadingAvatar}
                                >
                                    {uploadingAvatar ? (
                                        <>
                                            <span className="ui-spinner" aria-hidden="true" />
                                            <span>Uploading...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Upload size={16} strokeWidth={2} aria-hidden="true" />
                                            <span>Upload Photo</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </section>

                    {/* Right Column: Profile Details + Change Password */}
                    <div className="profile-forms-col">
                        <form className="ui-card profile-section-card" onSubmit={handleSaveProfile} noValidate>
                            <h2>Profile Details</h2>
                            <p className="profile-section-sub">
                                Keep your name, contact information, and bio up to date.
                            </p>

                            {profileServerError && (
                                <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{profileServerError}</span>
                                </div>
                            )}

                            {profileSuccess && (
                                <div className="ui-alert ui-alert-success" role="status" style={{ marginBottom: "14px" }}>
                                    <CheckCircle2 size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{profileSuccess}</span>
                                </div>
                            )}

                            <div className="profile-form-grid">
                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-name">
                                        Full Name <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="profile-name"
                                        type="text"
                                        className={`ui-input${profileErrors.name ? " is-invalid" : ""}`}
                                        value={form.name}
                                        onChange={(e) => {
                                            setForm(prev => ({ ...prev, name: e.target.value }));
                                            setProfileErrors(prev => ({ ...prev, name: "" }));
                                            setProfileSuccess("");
                                        }}
                                        aria-invalid={Boolean(profileErrors.name)}
                                        aria-describedby={profileErrors.name ? "profile-name-error" : undefined}
                                    />
                                    {profileErrors.name && (
                                        <p id="profile-name-error" className="ui-field-error" role="alert">
                                            {profileErrors.name}
                                        </p>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-email">
                                        Email Address <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="profile-email"
                                        type="email"
                                        className={`ui-input${profileErrors.email ? " is-invalid" : ""}`}
                                        value={form.email}
                                        onChange={(e) => {
                                            setForm(prev => ({ ...prev, email: e.target.value }));
                                            setProfileErrors(prev => ({ ...prev, email: "" }));
                                            setProfileSuccess("");
                                        }}
                                        aria-invalid={Boolean(profileErrors.email)}
                                        aria-describedby={profileErrors.email ? "profile-email-error" : undefined}
                                    />
                                    {profileErrors.email && (
                                        <p id="profile-email-error" className="ui-field-error" role="alert">
                                            {profileErrors.email}
                                        </p>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-phone">Phone Number</label>
                                    <input
                                        id="profile-phone"
                                        type="tel"
                                        placeholder="Optional phone"
                                        className="ui-input"
                                        value={form.phone}
                                        onChange={(e) => {
                                            setForm(prev => ({ ...prev, phone: e.target.value }));
                                            setProfileSuccess("");
                                        }}
                                    />
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-location">Location</label>
                                    <input
                                        id="profile-location"
                                        type="text"
                                        placeholder="City, Country"
                                        className="ui-input"
                                        value={form.location}
                                        onChange={(e) => {
                                            setForm(prev => ({ ...prev, location: e.target.value }));
                                            setProfileSuccess("");
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="ui-field" style={{ marginTop: "14px" }}>
                                <label className="ui-label" htmlFor="profile-bio">Bio</label>
                                <textarea
                                    id="profile-bio"
                                    placeholder="A brief note about yourself..."
                                    className={`ui-textarea${profileErrors.bio ? " is-invalid" : ""}`}
                                    value={form.bio}
                                    onChange={(e) => {
                                        setForm(prev => ({ ...prev, bio: e.target.value }));
                                        setProfileErrors(prev => ({ ...prev, bio: "" }));
                                        setProfileSuccess("");
                                    }}
                                />
                                {profileErrors.bio && (
                                    <p className="ui-field-error" role="alert">{profileErrors.bio}</p>
                                )}
                            </div>

                            <div className="profile-form-actions">
                                <button type="submit" className="ui-btn ui-btn-primary" disabled={savingProfile}>
                                    {savingProfile ? (
                                        <>
                                            <span className="ui-spinner" aria-hidden="true" />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Save size={16} strokeWidth={2} aria-hidden="true" />
                                            <span>Save Profile</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>

                        <form className="ui-card profile-section-card" onSubmit={handleChangePassword} noValidate>
                            <h2>Change Password</h2>
                            <p className="profile-section-sub">
                                Verify your existing password before setting a new bcrypt-hashed password.
                            </p>

                            {pwServerError && (
                                <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{pwServerError}</span>
                                </div>
                            )}

                            {pwSuccess && (
                                <div className="ui-alert ui-alert-success" role="status" style={{ marginBottom: "14px" }}>
                                    <CheckCircle2 size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{pwSuccess}</span>
                                </div>
                            )}

                            <div className="profile-pw-fields">
                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-old-pw">
                                        Current Password <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <div className="profile-pw-wrap">
                                        <input
                                            id="profile-old-pw"
                                            type={showOldPw ? "text" : "password"}
                                            autoComplete="current-password"
                                            className={`ui-input profile-pw-input${pwErrors.oldPassword ? " is-invalid" : ""}`}
                                            value={pwForm.oldPassword}
                                            onChange={(e) => {
                                                setPwForm(prev => ({ ...prev, oldPassword: e.target.value }));
                                                setPwErrors(prev => ({ ...prev, oldPassword: "" }));
                                                setPwServerError("");
                                                setPwSuccess("");
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="profile-pw-toggle"
                                            onClick={() => setShowOldPw(prev => !prev)}
                                            aria-label={showOldPw ? "Hide current password" : "Show current password"}
                                        >
                                            {showOldPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                                        </button>
                                    </div>
                                    {pwErrors.oldPassword && (
                                        <p className="ui-field-error" role="alert">{pwErrors.oldPassword}</p>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-new-pw">
                                        New Password <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <div className="profile-pw-wrap">
                                        <input
                                            id="profile-new-pw"
                                            type={showNewPw ? "text" : "password"}
                                            autoComplete="new-password"
                                            className={`ui-input profile-pw-input${pwErrors.newPassword ? " is-invalid" : ""}`}
                                            value={pwForm.newPassword}
                                            onChange={(e) => {
                                                setPwForm(prev => ({ ...prev, newPassword: e.target.value }));
                                                setPwErrors(prev => ({ ...prev, newPassword: "" }));
                                                setPwServerError("");
                                                setPwSuccess("");
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="profile-pw-toggle"
                                            onClick={() => setShowNewPw(prev => !prev)}
                                            aria-label={showNewPw ? "Hide new password" : "Show new password"}
                                        >
                                            {showNewPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                                        </button>
                                    </div>
                                    {pwErrors.newPassword && (
                                        <p className="ui-field-error" role="alert">{pwErrors.newPassword}</p>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="profile-confirm-pw">
                                        Confirm New Password <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <div className="profile-pw-wrap">
                                        <input
                                            id="profile-confirm-pw"
                                            type={showConfirmPw ? "text" : "password"}
                                            autoComplete="new-password"
                                            className={`ui-input profile-pw-input${pwErrors.confirmPassword ? " is-invalid" : ""}`}
                                            value={pwForm.confirmPassword}
                                            onChange={(e) => {
                                                setPwForm(prev => ({ ...prev, confirmPassword: e.target.value }));
                                                setPwErrors(prev => ({ ...prev, confirmPassword: "" }));
                                                setPwServerError("");
                                                setPwSuccess("");
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="profile-pw-toggle"
                                            onClick={() => setShowConfirmPw(prev => !prev)}
                                            aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                                        >
                                            {showConfirmPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                                        </button>
                                    </div>
                                    {pwErrors.confirmPassword && (
                                        <p className="ui-field-error" role="alert">{pwErrors.confirmPassword}</p>
                                    )}
                                </div>
                            </div>

                            <div className="profile-form-actions">
                                <button type="submit" className="ui-btn ui-btn-primary" disabled={savingPw}>
                                    {savingPw ? (
                                        <>
                                            <span className="ui-spinner" aria-hidden="true" />
                                            <span>Updating...</span>
                                        </>
                                    ) : (
                                        <>
                                            <KeyRound size={16} strokeWidth={2} aria-hidden="true" />
                                            <span>Update Password</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </TaskLayout>
    );
}

export default ProfilePage;
