import { Link } from "react-router-dom";
import { SERVER_URL } from "../api";
import Navbar from "../components/Navbar";
import { useCart } from "../context/CartContext";

function Cart() {
    const { cart, updateQty, removeFromCart, clearCart } = useCart();

    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <h1>Your Cart</h1>

                {cart.length === 0 ? (
                    <div className="empty-box">
                        <p>Your cart is empty.</p>
                        <Link className="btn-link" to="/shop">Browse Products</Link>
                    </div>
                ) : (
                    <>
                        <div className="cart-list">
                            {cart.map(item => (
                                <div className="cart-item" key={item._id}>
                                    <div className="cart-item-info">
                                        {item.image ? (
                                            <img
                                                src={item.image.startsWith("/uploads/")
                                                    ? `${SERVER_URL}${item.image}`
                                                    : item.image}
                                                alt={item.name}
                                            />
                                        ) : (
                                            <div className="cart-thumb-placeholder">No Img</div>
                                        )}

                                        <div>
                                            <h3>{item.name}</h3>
                                            <p>₹{item.price.toFixed(2)} each</p>
                                        </div>
                                    </div>

                                    <div className="cart-item-controls">
                                        <button
                                            onClick={() => updateQty(item._id, item.qty - 1)}
                                            disabled={item.qty <= 1}
                                        >
                                            -
                                        </button>

                                        <span>{item.qty}</span>

                                        <button
                                            onClick={() => updateQty(item._id, item.qty + 1)}
                                            disabled={item.stock !== undefined && item.qty >= item.stock}
                                        >
                                            +
                                        </button>

                                        <strong className="cart-subtotal">
                                            ₹{(item.price * item.qty).toFixed(2)}
                                        </strong>

                                        <button
                                            className="danger-btn"
                                            onClick={() => removeFromCart(item._id)}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="cart-summary">
                            <h2>Total: ₹{totalAmount.toFixed(2)}</h2>

                            <div className="cart-summary-actions">
                                <button className="secondary-btn" onClick={clearCart}>
                                    Clear Cart
                                </button>

                                <Link className="btn-link" to="/checkout">
                                    Proceed to Checkout
                                </Link>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

export default Cart;
