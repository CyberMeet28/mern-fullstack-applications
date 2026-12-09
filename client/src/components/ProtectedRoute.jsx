import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ children }) {
    const { token, user, loading } = useAuth();

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (loading && !user) {
        return (
            <div className="ui-shell">
                <div className="ui-loading-box">
                    <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                    <span>Verifying session...</span>
                </div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return children;
}

export default ProtectedRoute;
