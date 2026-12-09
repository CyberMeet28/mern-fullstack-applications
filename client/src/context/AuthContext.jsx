import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));

    const refreshUser = useCallback(async () => {
        const currentToken = localStorage.getItem("token");
        if (!currentToken) {
            setToken(null);
            setUser(null);
            setLoading(false);
            return null;
        }

        setLoading(true);
        try {
            const res = await api.get("/auth/me");
            setToken(currentToken);
            setUser(res.data);
            return res.data;
        } catch (err) {
            if (err.response?.status === 401 || err.response?.status === 404) {
                localStorage.removeItem("token");
                setToken(null);
                setUser(null);
            }
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshUser();
    }, [refreshUser]);

    const loginUser = useCallback((newToken, userData = null) => {
        localStorage.setItem("token", newToken);
        setToken(newToken);
        if (userData) {
            setUser(userData);
            setLoading(false);
        } else {
            refreshUser();
        }
    }, [refreshUser]);

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
        setLoading(false);
    }, []);

    const updateUser = useCallback((nextUser) => {
        setUser(nextUser);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                token,
                user,
                loading,
                isAuthenticated: Boolean(token && user),
                loginUser,
                logout,
                refreshUser,
                updateUser
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth must be used inside AuthProvider");
    }
    return ctx;
}
