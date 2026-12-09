import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

function getTaskMeta(pathname) {
    if (pathname.startsWith("/blog")) {
        return { group: "blog", title: "Blog App" };
    }
    if (
        pathname.startsWith("/shop") ||
        pathname === "/cart" ||
        pathname === "/checkout" ||
        pathname === "/orders" ||
        pathname.startsWith("/admin/products")
    ) {
        return { group: "shop", title: "Mini E-Commerce" };
    }
    if (pathname === "/expenses") {
        return { group: "expense", title: "Expense Tracker" };
    }
    if (pathname === "/dashboard") {
        return { group: "todo", title: "Todo App" };
    }
    return { group: "default", title: "MERN Task" };
}

function Navbar() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { token, user, logout } = useAuth();
    const { cart } = useCart();

    const { group, title } = getTaskMeta(pathname);
    const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const activeUser = token ? user : null;

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <nav className="blog-navbar">
            <div className="blog-navbar-brand">
                <Link to="/" className="nav-back-home">
                    ← Back to Home
                </Link>
                <h2>{title}</h2>
            </div>

            <div>
                {group === "blog" && (
                    <>
                        <Link to="/blog">Posts</Link>
                        {token && <Link to="/blog/create">Create Post</Link>}
                    </>
                )}

                {group === "shop" && (
                    <>
                        <Link to="/shop">Products</Link>
                        <Link to="/cart">Cart ({cartCount})</Link>
                        {token && <Link to="/orders">My Orders</Link>}
                        {activeUser?.role === "admin" && (
                            <Link to="/admin/products">Admin Products</Link>
                        )}
                    </>
                )}

                {token ? (
                    <button type="button" onClick={handleLogout}>Logout</button>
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
