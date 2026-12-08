import { useState, useEffect } from "react";
import api from "../api";
import Navbar from "../components/Navbar";

const emptyForm = {
    name: "",
    price: "",
    description: "",
    image: "",
    stock: "",
    category: ""
};

function AdminProducts() {
    const [products, setProducts] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState("");

    const loadProducts = () => {
        api.get("/products")
            .then(res => setProducts(res.data))
            .catch(() => setError("Failed to load products"));
    };

    useEffect(() => {
        loadProducts();
    }, []);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const resetForm = () => {
        setForm(emptyForm);
        setEditingId(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const payload = {
            name: form.name,
            price: Number(form.price),
            description: form.description,
            image: form.image,
            stock: Number(form.stock),
            category: form.category
        };

        try {
            if (editingId) {
                await api.put(`/products/${editingId}`, payload);
                alert("Product updated successfully");
            } else {
                await api.post("/products", payload);
                alert("Product added successfully");
            }

            resetForm();
            loadProducts();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save product");
        }
    };

    const handleEdit = (product) => {
        setEditingId(product._id);
        setForm({
            name: product.name,
            price: product.price,
            description: product.description,
            image: product.image || "",
            stock: product.stock,
            category: product.category
        });
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this product?")) return;

        try {
            await api.delete(`/products/${id}`);
            loadProducts();
        } catch (err) {
            alert(err.response?.data?.message || "Delete failed");
        }
    };

    return (
        <>
            <Navbar />

            <div className="shop-container">
                <h1>Admin: Manage Products</h1>

                <form className="admin-product-form" onSubmit={handleSubmit}>
                    <h2>{editingId ? "Edit Product" : "Add New Product"}</h2>

                    {error && <p className="error-text">{error}</p>}

                    <input
                        name="name"
                        placeholder="Product name"
                        value={form.name}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="category"
                        placeholder="Category (e.g. Electronics)"
                        value={form.category}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="price"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Price (₹)"
                        value={form.price}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="stock"
                        type="number"
                        min="0"
                        placeholder="Stock quantity"
                        value={form.stock}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="image"
                        placeholder="Image URL (optional)"
                        value={form.image}
                        onChange={handleChange}
                    />

                    <textarea
                        name="description"
                        placeholder="Product description"
                        value={form.description}
                        onChange={handleChange}
                        required
                    />

                    <div className="admin-form-actions">
                        <button type="submit">
                            {editingId ? "Update Product" : "Add Product"}
                        </button>

                        {editingId && (
                            <button
                                type="button"
                                className="secondary-btn"
                                onClick={resetForm}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>

                <h2>All Products ({products.length})</h2>

                <div className="admin-product-list">
                    {products.map(product => (
                        <div className="admin-product-row" key={product._id}>
                            <div>
                                <strong>{product.name}</strong>
                                <p>
                                    {product.category} | ₹{product.price.toFixed(2)} | Stock: {product.stock}
                                </p>
                            </div>

                            <div className="admin-row-actions">
                                <button onClick={() => handleEdit(product)}>Edit</button>
                                <button
                                    className="danger-btn"
                                    onClick={() => handleDelete(product._id)}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}

export default AdminProducts;
