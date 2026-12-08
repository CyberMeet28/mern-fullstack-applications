import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import api, { SERVER_URL } from "../api";
import Navbar from "../components/Navbar";
import { useCart } from "../context/CartContext";

function ProductDetail() {
    const { id } = useParams();
    const { addToCart } = useCart();

    const [product, setProduct] = useState(null);
    const [qty, setQty] = useState(1);
    const [error, setError] = useState("");
    const [addedMsg, setAddedMsg] = useState("");

    useEffect(() => {
        api.get(`/products/${id}`)
            .then(res => setProduct(res.data))
            .catch(() => setError("Product not found"));
    }, [id]);

    const handleAdd = () => {
        addToCart(product, qty);
        setAddedMsg("Added to cart!");
        setTimeout(() => setAddedMsg(""), 2000);
    };

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <Link to="/shop" className="back-link">← Back to Shop</Link>

                {error ? (
                    <p className="error-text">{error}</p>
                ) : !product ? (
                    <p>Loading...</p>
                ) : (
                    <div className="product-detail-card">
                        {product.image ? (
                            <img
                                className="product-detail-image"
                                src={product.image.startsWith("/uploads/")
                                    ? `${SERVER_URL}${product.image}`
                                    : product.image}
                                alt={product.name}
                            />
                        ) : (
                            <div className="product-placeholder detail-placeholder">No Image</div>
                        )}

                        <div className="product-detail-info">
                            <span className="product-category">{product.category}</span>
                            <h1>{product.name}</h1>
                            <p className="product-price">₹{product.price.toFixed(2)}</p>
                            <p className="product-stock">
                                {product.stock > 0 ? `Available Stock: ${product.stock}` : "Out of Stock"}
                            </p>
                            <p className="product-description">{product.description}</p>

                            {product.stock > 0 && (
                                <div className="detail-buy-row">
                                    <label>
                                        Qty:
                                        <input
                                            type="number"
                                            min="1"
                                            max={product.stock}
                                            value={qty}
                                            onChange={e => {
                                                const val = parseInt(e.target.value, 10) || 1;
                                                setQty(Math.min(Math.max(1, val), product.stock));
                                            }}
                                        />
                                    </label>

                                    <button onClick={handleAdd}>Add to Cart</button>
                                </div>
                            )}

                            {addedMsg && <p className="success-text">{addedMsg}</p>}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

export default ProductDetail;
