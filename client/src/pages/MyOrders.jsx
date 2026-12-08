import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import Navbar from "../components/Navbar";

function MyOrders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        api.get("/orders/my")
            .then(res => setOrders(res.data))
            .catch(() => setError("Failed to load orders"))
            .finally(() => setLoading(false));
    }, []);

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <h1>My Orders</h1>

                {loading && <p>Loading...</p>}
                {error && <p className="error-text">{error}</p>}

                {!loading && !error && orders.length === 0 && (
                    <div className="empty-box">
                        <p>You have not placed any orders yet.</p>
                        <Link className="btn-link" to="/shop">Start Shopping</Link>
                    </div>
                )}

                <div className="orders-list">
                    {orders.map(order => (
                        <div className="order-card" key={order._id}>
                            <div className="order-header">
                                <div>
                                    <strong>Order #{order._id}</strong>
                                    <p className="order-date">
                                        {new Date(order.createdAt).toLocaleString()}
                                    </p>
                                </div>

                                <span className={`status-badge status-${order.status}`}>
                                    {order.status}
                                </span>
                            </div>

                            <div className="order-items">
                                {order.items.map((item, idx) => (
                                    <div className="checkout-row" key={idx}>
                                        <span>
                                            {item.product?.name || "Product unavailable"} x {item.qty}
                                        </span>
                                        <span>₹{(item.price * item.qty).toFixed(2)}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="checkout-total">
                                <strong>Total Paid</strong>
                                <strong>₹{order.totalAmount.toFixed(2)}</strong>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}

export default MyOrders;
