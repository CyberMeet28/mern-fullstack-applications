import { createContext, useContext, useState, useCallback, useRef } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const nextIdRef = useRef(1);

    const dismissToast = useCallback((id) => {
        setToasts(prev => prev.filter(item => item.id !== id));
    }, []);

    const showToast = useCallback((message, type = "info", duration = 3800) => {
        const id = nextIdRef.current++;
        setToasts(prev => [...prev.slice(-3), { id, message, type }]);

        if (duration > 0) {
            setTimeout(() => {
                setToasts(prev => prev.filter(item => item.id !== id));
            }, duration);
        }

        return id;
    }, []);

    return (
        <ToastContext.Provider value={{ showToast, dismissToast }}>
            {children}
            <div
                className="ui-toast-region"
                role="region"
                aria-label="Notifications"
                aria-live="polite"
            >
                {toasts.map(toast => (
                    <div
                        key={toast.id}
                        className={`ui-toast ui-toast-${toast.type}`}
                        role={toast.type === "error" ? "alert" : "status"}
                    >
                        <span className="ui-toast-icon" aria-hidden="true">
                            {toast.type === "success" && <CheckCircle2 size={18} strokeWidth={2} />}
                            {toast.type === "error" && <AlertCircle size={18} strokeWidth={2} />}
                            {toast.type === "info" && <Info size={18} strokeWidth={2} />}
                        </span>
                        <span className="ui-toast-message">{toast.message}</span>
                        <button
                            type="button"
                            className="ui-toast-close"
                            onClick={() => dismissToast(toast.id)}
                            aria-label="Dismiss notification"
                        >
                            <X size={15} strokeWidth={2} aria-hidden="true" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error("useToast must be used inside ToastProvider");
    }
    return ctx;
}
