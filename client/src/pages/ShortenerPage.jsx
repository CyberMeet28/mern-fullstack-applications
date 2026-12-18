import { useState, useEffect, useCallback } from "react";
import {
    Link2,
    Copy,
    BarChart3,
    Trash2,
    ExternalLink,
    AlertCircle,
    QrCode
} from "lucide-react";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from "recharts";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/shortener.css";

function ShortenerPage() {
    const { showToast } = useToast();

    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);

    const [originalUrl, setOriginalUrl] = useState("");
    const [alias, setAlias] = useState("");
    const [expiresAt, setExpiresAt] = useState("");
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState("");

    const [selectedStats, setSelectedStats] = useState(null);
    const [loadingStats, setLoadingStats] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const getShortUrl = (code) => `${window.location.origin}/s/${code}`;

    const loadLinks = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get("/links");
            setLinks(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load links", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadLinks();
    }, [loadLinks]);

    const loadStats = async (linkId) => {
        setLoadingStats(true);
        try {
            const res = await api.get(`/links/${linkId}/stats`);
            setSelectedStats(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load analytics", "error");
        } finally {
            setLoadingStats(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError("");

        if (!originalUrl.trim()) {
            setFormError("Please enter a valid HTTP or HTTPS URL.");
            return;
        }

        setCreating(true);
        try {
            const res = await api.post("/links", {
                originalUrl: originalUrl.trim(),
                ...(alias.trim() ? { alias: alias.trim() } : {}),
                ...(expiresAt ? { expiresAt } : {})
            });

            setLinks(prev => [res.data, ...prev]);
            setOriginalUrl("");
            setAlias("");
            setExpiresAt("");
            showToast("Short link created!", "success");
            await loadStats(res.data._id);
        } catch (err) {
            const msg = err.response?.data?.message || "Could not shorten URL";
            setFormError(msg);
            showToast(msg, "error");
        } finally {
            setCreating(false);
        }
    };

    const handleCopy = async (code) => {
        const url = getShortUrl(code);
        try {
            await navigator.clipboard.writeText(url);
            showToast("Short link copied to clipboard", "success");
        } catch {
            showToast(url, "info");
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await api.delete(`/links/${deleteTarget._id}`);
            setLinks(prev => prev.filter(l => l._id !== deleteTarget._id));
            if (selectedStats?.link?._id === deleteTarget._id) {
                setSelectedStats(null);
            }
            showToast("Short link deleted", "info");
            setDeleteTarget(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete link", "error");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <TaskLayout
            taskNumber="16"
            title="URL Shortener with Analytics"
            subtitle="Shorten URLs with custom aliases, optional expiry, QR codes, and daily click analytics."
        >
            <div className="short-workspace short-shell">
                <form className="short-card" onSubmit={handleCreate} noValidate>
                    <h2 style={{ margin: "0 0 14px", fontSize: "18px" }}>Shorten a URL</h2>

                    {formError && (
                        <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "12px" }}>
                            <AlertCircle size={18} />
                            <span>{formError}</span>
                        </div>
                    )}

                    <div className="short-form-grid">
                        <div className="ui-field">
                            <label className="ui-label" htmlFor="short-url-input">Long URL *</label>
                            <input
                                id="short-url-input"
                                type="url"
                                className="ui-input"
                                placeholder="https://example.com/very/long/path"
                                value={originalUrl}
                                onChange={(e) => setOriginalUrl(e.target.value)}
                                required
                            />
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="short-alias-input">Custom Alias (optional)</label>
                            <input
                                id="short-alias-input"
                                type="text"
                                className="ui-input"
                                placeholder="e.g. my-link"
                                value={alias}
                                onChange={(e) => setAlias(e.target.value)}
                            />
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="short-expiry-input">Expiry Date (optional)</label>
                            <input
                                id="short-expiry-input"
                                type="datetime-local"
                                className="ui-input"
                                value={expiresAt}
                                onChange={(e) => setExpiresAt(e.target.value)}
                            />
                        </div>

                        <button type="submit" className="ui-btn ui-btn-primary" disabled={creating}>
                            <Link2 size={16} />
                            <span>{creating ? "Creating..." : "Shorten"}</span>
                        </button>
                    </div>
                </form>

                <div className="short-main-grid">
                    <section className="short-card" aria-label="Saved short links">
                        <h2 style={{ margin: "0 0 14px", fontSize: "18px" }}>
                            Your Links ({links.length})
                        </h2>

                        {loading ? (
                            <div className="ui-loading-box">
                                <span className="ui-spinner ui-spinner-dark" />
                                <span>Loading links...</span>
                            </div>
                        ) : links.length === 0 ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon">
                                    <Link2 size={22} />
                                </div>
                                <h3>No shortened links yet</h3>
                                <p>Paste a URL above to generate your first short link and QR code.</p>
                            </div>
                        ) : (
                            <div className="short-link-list">
                                {links.map(link => {
                                    const shortUrl = getShortUrl(link.code);
                                    const isExpired = link.expiresAt && new Date(link.expiresAt) <= new Date();
                                    const isSelected = selectedStats?.link?._id === link._id;

                                    return (
                                        <div
                                            key={link._id}
                                            className={`short-link-item${isSelected ? " is-selected" : ""}`}
                                        >
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div className="short-code-badge">{shortUrl}</div>
                                                <div className="short-orig-url">{link.originalUrl}</div>
                                                <div style={{ fontSize: "12px", color: "var(--sh-muted)" }}>
                                                    Clicks: <strong>{link.clickCount || 0}</strong>
                                                    {link.expiresAt && (
                                                        <span>
                                                            {" "}· {isExpired ? "Expired" : `Expires ${new Date(link.expiresAt).toLocaleDateString()}`}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                                    onClick={() => handleCopy(link.code)}
                                                >
                                                    <Copy size={14} />
                                                    <span>Copy</span>
                                                </button>
                                                <a
                                                    href={shortUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                                    aria-label="Open short link"
                                                >
                                                    <ExternalLink size={14} />
                                                </a>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-primary ui-btn-sm"
                                                    onClick={() => loadStats(link._id)}
                                                >
                                                    <BarChart3 size={14} />
                                                    <span>Stats</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-danger ui-btn-sm"
                                                    onClick={() => setDeleteTarget(link)}
                                                    aria-label="Delete link"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <section className="short-card" aria-label="Click analytics">
                        <h2 style={{ margin: "0 0 14px", fontSize: "18px" }}>Link Analytics & QR Code</h2>

                        {loadingStats ? (
                            <div className="ui-loading-box">
                                <span className="ui-spinner ui-spinner-dark" />
                                <span>Loading analytics...</span>
                            </div>
                        ) : !selectedStats ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon">
                                    <QrCode size={22} />
                                </div>
                                <p>Select <strong>Stats</strong> on any link to view its QR code and daily clicks.</p>
                            </div>
                        ) : (
                            <>
                                <div className="short-qr-box">
                                    <img src={selectedStats.link.qrCode} alt="QR Code" />
                                    <div style={{ minWidth: 0 }}>
                                        <div className="short-code-badge">
                                            {getShortUrl(selectedStats.link.code)}
                                        </div>
                                        <p style={{ margin: "6px 0", fontSize: "14px" }}>
                                            Total Clicks: <strong>{selectedStats.totalClicks}</strong>
                                        </p>
                                        <a
                                            href={selectedStats.link.qrCode}
                                            download={`qr-${selectedStats.link.code}.png`}
                                            className="ui-btn ui-btn-secondary ui-btn-sm"
                                        >
                                            Download QR
                                        </a>
                                    </div>
                                </div>

                                <h3 style={{ fontSize: "15px", margin: "0 0 8px" }}>Daily Clicks</h3>
                                {selectedStats.daily.length === 0 ? (
                                    <p style={{ fontSize: "13.5px", color: "var(--sh-muted)" }}>
                                        No clicks recorded yet. Visit the short link to record a click.
                                    </p>
                                ) : (
                                    <div className="short-chart-box">
                                        <ResponsiveContainer width="100%" height={220}>
                                            <BarChart data={selectedStats.daily}>
                                                <CartesianGrid strokeDasharray="3 3" />
                                                <XAxis dataKey="date" />
                                                <YAxis allowDecimals={false} />
                                                <Tooltip />
                                                <Bar dataKey="clicks" fill="#0284c7" name="Clicks" />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}

                                <div className="short-breakdown-grid">
                                    <div className="short-mini-box">
                                        <h4>Devices</h4>
                                        {selectedStats.devices.length === 0 ? (
                                            <span style={{ fontSize: "12.5px", color: "var(--sh-muted)" }}>No data</span>
                                        ) : (
                                            selectedStats.devices.map(d => (
                                                <div key={d.device} className="short-mini-row">
                                                    <span>{d.device}</span>
                                                    <strong>{d.count}</strong>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    <div className="short-mini-box">
                                        <h4>Top Referrers</h4>
                                        {selectedStats.referrers.length === 0 ? (
                                            <span style={{ fontSize: "12.5px", color: "var(--sh-muted)" }}>No data</span>
                                        ) : (
                                            selectedStats.referrers.map(r => (
                                                <div key={r.referrer} className="short-mini-row">
                                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", maxWidth: "130px" }}>
                                                        {r.referrer}
                                                    </span>
                                                    <strong>{r.count}</strong>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            </div>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                title="Delete Short Link?"
                message={`Delete /s/${deleteTarget?.code || ""} and all its recorded clicks?`}
                confirmLabel="Delete"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </TaskLayout>
    );
}

export default ShortenerPage;
