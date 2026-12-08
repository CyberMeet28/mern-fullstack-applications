import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { useCart } from "../context/CartContext";

function Navbar() {
    const navigate = useNavigate();
    const token = localStorage.getItem("token");
    const { cart } = useCart();
    const [user, setUser] = useState(null);

    const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

    useEffect(() => {
        if (!token) return;

        api.get("/auth/me")
            .then(res => setUser(res.data))
            .catch(() => setUser(null));
    }, [token]);

    const activeUser = token ? user : null;

    const logout = () => {
        localStorage.removeItem("token");
        setUser(null);
        navigate("/login");
    };

    return (
        <nav className="blog-navbar">
            <h2>MERN App</h2>

            <div>
                <Link to="/shop">Shop</Link>
                <Link to="/blog">Blogs</Link>
                <Link to="/cart">Cart ({cartCount})</Link>

                {token ? (
                    <>
                        <Link to="/dashboard">Todos</Link>
                        <Link to="/blog/create">Create Post</Link>
                        <Link to="/expenses">Expense Tracker</Link>
                        <Link to="/orders">My Orders</Link>

                        {activeUser?.role === "admin" && (
                            <Link to="/admin/products">Admin Products</Link>
                        )}

                        <button onClick={logout}>Logout</button>
                    </>
                ) : (
                    <>
                        <Link to="/login">Login</Link>
                        <Link to="/register">Register</Link>
                    </>
                )}
            </div>
        </nav>
    );
}

export default Navbar;
