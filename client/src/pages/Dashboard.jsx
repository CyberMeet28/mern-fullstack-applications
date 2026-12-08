import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import TodoApp from "../TodoApp";
import Navbar from "../components/Navbar";
function Dashboard() {
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");

    const navigate = useNavigate();

    useEffect(() => {
        api.get("/auth/me")
            .then(res => setUser(res.data))
            .catch(err => {
                if (
                    err.response?.status === 401 ||
                    err.response?.status === 404
                ) {
                    localStorage.removeItem("token");
                    navigate("/login");
                } else {
                    setError("Unable to load profile");
                }
            });
    }, [navigate]);

    const logout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    if (error) return <p>{error}</p>;
    if (!user) return <p>Loading...</p>;
return (
    <>
        <Navbar />

        <h2 style={{ textAlign: "center" }}>
            Welcome, {user.name}
        </h2>

        <TodoApp />
    </>
);
}

export default Dashboard;