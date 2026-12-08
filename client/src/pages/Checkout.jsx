import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import Navbar from "../components/Navbar";
import { useCart } from "../context/CartContext";

function Checkout() {
    const { cart, clearCart } = useCart();
    const navigate = useNavigate();

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    const placeOrder = async () => {
        setSubmitting(true);
        setError("");

        try {
            const items = cart.map(item => ({
                product: item._id,
                qty: item.qty
            }));

            await api.post("/orders", { items });

            clearCart();
            alert("Order placed successfully!");
            navigate("/orders");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to place order");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <h1>Checkout</h1>

                {cart.length === 0 ? (
                    <div className="empty-box">
                        <p>Your cart is empty.</p>
                        <Link className="btn-link" to="/shop">Back to Shop</Link>
                    </div>
                ) : (
                    <div className="checkout-card">
                        <h2>Order Summary</h2>

                        <div className="checkout-items">
                            {cart.map(item => (
                                <div className="checkout-row" key={item._id}>
                                    <span>{item.name} x {item.qty}</span>
                                    <span>₹{(item.price * item.qty).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div className="checkout-total">
                            <strong>Estimated Total</strong>
                            <strong>₹{totalAmount.toFixed(2)}</strong>
                        </div>

                        {error && <p className="error-text">{error}</p>}

                        <div className="checkout-actions">
                            <Link to="/cart">Back to Cart</Link>

                            <button
                                onClick={placeOrder}
                                disabled={submitting}
                            >
                                {submitting ? "Placing Order..." : "Place Order"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

export default Checkout;
