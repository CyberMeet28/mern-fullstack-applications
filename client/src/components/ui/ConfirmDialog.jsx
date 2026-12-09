import { useEffect, useRef } from "react";
import { AlertTriangle, X } from "lucide-react";

function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    variant = "danger",
    loading = false,
    onConfirm,
    onCancel
}) {
    const cancelBtnRef = useRef(null);
    const openerRef = useRef(null);

    useEffect(() => {
        if (open) {
            openerRef.current = document.activeElement;
            const timer = setTimeout(() => {
                cancelBtnRef.current?.focus();
            }, 20);

            const handleKeyDown = (e) => {
                if (e.key === "Escape" && !loading) {
                    onCancel();
                }
            };

            window.addEventListener("keydown", handleKeyDown);
            return () => {
                clearTimeout(timer);
                window.removeEventListener("keydown", handleKeyDown);
            };
        }

        if (openerRef.current && typeof openerRef.current.focus === "function") {
            openerRef.current.focus();
            openerRef.current = null;
        }
    }, [open, loading, onCancel]);

    if (!open) return null;

    return (
        <div
            className="ui-modal-backdrop"
            role="presentation"
            onClick={(e) => {
                if (e.target === e.currentTarget && !loading) {
                    onCancel();
                }
            }}
        >
            <div
                className="ui-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ui-confirm-title"
                aria-describedby="ui-confirm-desc"
            >
                <div className="ui-modal-header">
                    <div className={`ui-modal-icon ui-modal-icon-${variant}`} aria-hidden="true">
                        <AlertTriangle size={20} strokeWidth={1.85} />
                    </div>
                    <button
                        type="button"
                        className="ui-icon-btn"
                        onClick={onCancel}
                        disabled={loading}
                        aria-label="Close dialog"
                    >
                        <X size={18} strokeWidth={1.85} aria-hidden="true" />
                    </button>
                </div>

                <h2 id="ui-confirm-title" className="ui-modal-title">
                    {title}
                </h2>
                <p id="ui-confirm-desc" className="ui-modal-desc">
                    {message}
                </p>

                <div className="ui-modal-actions">
                    <button
                        ref={cancelBtnRef}
                        type="button"
                        className="ui-btn ui-btn-secondary"
                        onClick={onCancel}
                        disabled={loading}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className={`ui-btn ${variant === "danger" ? "ui-btn-danger" : "ui-btn-primary"}`}
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? "Processing..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmDialog;
