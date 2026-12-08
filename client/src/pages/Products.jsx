import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api, { SERVER_URL } from "../api";
import Navbar from "../components/Navbar";
import { useCart } from "../context/CartContext";

function Products() {
    const [products, setProducts] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const { addToCart } = useCart();

    useEffect(() => {
        api.get("/products")
            .then(res => setProducts(res.data))
            .catch(() => setError("Failed to load products"))
            .finally(() => setLoading(false));
    }, []);

    const categories = ["All", ...new Set(products.map(p => p.category))];

    const filteredProducts = selectedCategory === "All"
        ? products
        : products.filter(p => p.category === selectedCategory);

    const handleAddToCart = (product) => {
        addToCart(product, 1);
        setMessage(`${product.name} added to cart`);
        setTimeout(() => setMessage(""), 2000);
    };

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <div className="shop-header">
                    <h1>Shop Products</h1>
                    {message && <span className="shop-toast">{message}</span>}
                </div>

                <div className="category-filters">
                    {categories.map(category => (
                        <button
                            key={category}
                            className={selectedCategory === category ? "category-btn active" : "category-btn"}
                            onClick={() => setSelectedCategory(category)}
                        >
                            {category}
                        </button>
                    ))}
                </div>

                {loading && <p>Loading...</p>}
                {error && <p className="error-text">{error}</p>}

                {!loading && !error && filteredProducts.length === 0 && (
                    <p>No products available</p>
                )}

                <div className="product-grid">
                    {filteredProducts.map(product => (
                        <div className="product-card" key={product._id}>
                            {product.image ? (
                                <img
                                    src={product.image.startsWith("/uploads/")
                                        ? `${SERVER_URL}${product.image}`
                                        : product.image}
                                    alt={product.name}
                                />
                            ) : (
                                <div className="product-placeholder">No Image</div>
                            )}

                            <span className="product-category">{product.category}</span>
                            <h2>{product.name}</h2>
                            <p className="product-price">₹{product.price.toFixed(2)}</p>
                            <p className="product-stock">
                                {product.stock > 0 ? `In stock: ${product.stock}` : "Out of stock"}
                            </p>

                            <div className="product-actions">
                                <Link className="btn-link" to={`/shop/${product._id}`}>
                                    View Details
                                </Link>

                                <button
                                    disabled={product.stock <= 0}
                                    onClick={() => handleAddToCart(product)}
                                >
                                    {product.stock > 0 ? "Add to Cart" : "Out of Stock"}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}

export default Products;
