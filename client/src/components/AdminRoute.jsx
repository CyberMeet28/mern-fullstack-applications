import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import api from "../api";

function AdminRoute({ children }) {
    const token = localStorage.getItem("token");
    const [status, setStatus] = useState(token ? "loading" : "unauthenticated");

    useEffect(() => {
        if (!token) return;

        api.get("/auth/me")
            .then(res => {
                if (res.data.role === "admin") {
                    setStatus("allowed");
                } else {
                    setStatus("forbidden");
                }
            })
            .catch(() => {
                localStorage.removeItem("token");
                setStatus("unauthenticated");
            });
    }, [token]);

    if (status === "loading") {
        return <p style={{ textAlign: "center", marginTop: "40px" }}>Loading...</p>;
    }

    if (status === "unauthenticated") {
        return <Navigate to="/login" replace />;
    }

    if (status === "forbidden") {
        return <Navigate to="/shop" replace />;
    }

    return children;
}

export default AdminRoute;
