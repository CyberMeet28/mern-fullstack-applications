import axios from "axios";

const rawUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

// Normalize so VITE_API_URL works with or without a trailing /api
export const SERVER_URL = rawUrl.endsWith("/api")
    ? rawUrl.slice(0, -4)
    : rawUrl;

const api = axios.create({
    baseURL: `${SERVER_URL}/api`
});

api.interceptors.request.use(config => {
    const token = localStorage.getItem("token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default api;