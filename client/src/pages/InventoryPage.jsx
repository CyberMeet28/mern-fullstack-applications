import { useState, useEffect, useCallback } from "react";
import {
    Package,
    AlertTriangle,
    Receipt,
    Download,
    Plus,
    Pencil,
    Trash2,
    FileSpreadsheet
} from "lucide-react";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from "recharts";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/inventory.css";

const EMPTY_PRODUCT = {
    name: "",
    sku: "",
    price: "",
    gstRate: "18",
    stock: "",
    reorderLevel: "5"
};

function InventoryPage() {
    const { showToast } = useToast();

    const [activeTab, setActiveTab] = useState("billing"); // billing | inventory | invoices | reports
    const [products, setProducts] = useState([]);
    const [lowStock, setLowStock] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);

    // Inventory form
    const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
    const [editingId, setEditingId] = useState(null);
    const [savingProduct, setSavingProduct] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Billing workspace
    const [customer, setCustomer] = useState({ name: "", phone: "", email: "", address: "" });
    const [billItems, setBillItems] = useState([]); // [{ productId, name, sku, price, gstRate, stock, qty }]
    const [creatingInvoice, setCreatingInvoice] = useState(false);

    // Reports
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [salesReport, setSalesReport] = useState({ totalRevenue: 0, totalTax: 0, invoiceCount: 0, daily: [] });

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [prodRes, lowRes, invRes] = await Promise.all([
                api.get("/inventory/products"),
                api.get("/inventory/products/low-stock"),
                api.get("/inventory/invoices")
            ]);
            setProducts(prodRes.data);
            setLowStock(lowRes.data);
            setInvoices(invRes.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load inventory data", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    const loadReports = useCallback(async () => {
        try {
            const params = {};
            if (fromDate) params.from = fromDate;
            if (toDate) params.to = toDate;
            const res = await api.get("/inventory/reports/sales", { params });
            setSalesReport(res.data);
        } catch {
            // Non-blocking
        }
    }, [fromDate, toDate]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    useEffect(() => {
        loadReports();
    }, [loadReports]);

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        setSavingProduct(true);
        const payload = {
            name: productForm.name.trim(),
            sku: productForm.sku.trim(),
            price: Number(productForm.price),
            gstRate: Number(productForm.gstRate),
            stock: Number(productForm.stock),
            reorderLevel: Number(productForm.reorderLevel)
        };

        try {
            if (editingId) {
                await api.put(`/inventory/products/${editingId}`, payload);
                showToast("Product updated", "success");
            } else {
                await api.post("/inventory/products", payload);
                showToast("Product added to inventory", "success");
            }
            setEditingId(null);
            setProductForm(EMPTY_PRODUCT);
            await loadAll();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save product", "error");
        } finally {
            setSavingProduct(false);
        }
    };

    const handleDeleteProduct = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await api.delete(`/inventory/products/${deleteTarget._id}`);
            showToast("Product deleted", "info");
            setDeleteTarget(null);
            await loadAll();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete product", "error");
        } finally {
            setDeleting(false);
        }
    };

    const addProductToBill = (product) => {
        if (product.stock <= 0) {
            showToast("Product is out of stock", "error");
            return;
        }
        setBillItems(prev => {
            const existing = prev.find(i => i.productId === product._id);
            if (existing) {
                if (existing.qty >= product.stock) return prev;
                return prev.map(i => (i.productId === product._id ? { ...i, qty: i.qty + 1 } : i));
            }
            return [
                ...prev,
                {
                    productId: product._id,
                    name: product.name,
                    sku: product.sku,
                    price: product.price,
                    gstRate: product.gstRate,
                    stock: product.stock,
                    qty: 1
                }
            ];
        });
    };

    const updateBillQty = (productId, qty) => {
        const num = parseInt(qty, 10);
        if (Number.isNaN(num) || num <= 0) {
            setBillItems(prev => prev.filter(i => i.productId !== productId));
            return;
        }
        setBillItems(prev => prev.map(i => (i.productId === productId ? { ...i, qty: num } : i)));
    };

    const liveSubtotal = billItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const liveTax = billItems.reduce((sum, i) => sum + (i.price * i.qty * i.gstRate) / 100, 0);
    const liveTotal = liveSubtotal + liveTax;

    const handleCreateInvoice = async (e) => {
        e.preventDefault();
        if (!customer.name.trim()) {
            showToast("Customer name is required", "error");
            return;
        }
        if (billItems.length === 0) {
            showToast("Add at least one item to the invoice", "error");
            return;
        }

        setCreatingInvoice(true);
        try {
            const res = await api.post("/inventory/invoices", {
                customer,
                items: billItems.map(i => ({ productId: i.productId, qty: i.qty }))
            });
            showToast(`Invoice ${res.data.number} created!`, "success");
            setCustomer({ name: "", phone: "", email: "", address: "" });
            setBillItems([]);
            await Promise.all([loadAll(), loadReports()]);
            setActiveTab("invoices");
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to create invoice", "error");
        } finally {
            setCreatingInvoice(false);
        }
    };

    const downloadAuthorizedFile = async (url, filename) => {
        try {
            const res = await api.get(url, { responseType: "blob" });
            const blobUrl = window.URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(blobUrl);
        } catch (err) {
            showToast(err.response?.data?.message || "Download failed", "error");
        }
    };

    return (
        <TaskLayout
            taskNumber="21"
            title="Inventory & Billing System"
            subtitle="Manage shop stock with SKU & low-stock alerts, generate GST PDF invoices, and track sales."
        >
            <div className="inv-workspace inv-shell">
                {lowStock.length > 0 && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertTriangle size={18} />
                        <span>
                            Low Stock Alert: {lowStock.map(p => `${p.name} (${p.stock} left)`).join(", ")}
                        </span>
                    </div>
                )}

                <div className="inv-tabs">
                    <button type="button" className={`inv-tab-btn${activeTab === "billing" ? " is-active" : ""}`} onClick={() => setActiveTab("billing")}>
                        Billing Workspace
                    </button>
                    <button type="button" className={`inv-tab-btn${activeTab === "inventory" ? " is-active" : ""}`} onClick={() => setActiveTab("inventory")}>
                        Inventory ({products.length})
                    </button>
                    <button type="button" className={`inv-tab-btn${activeTab === "invoices" ? " is-active" : ""}`} onClick={() => setActiveTab("invoices")}>
                        Invoices ({invoices.length})
                    </button>
                    <button type="button" className={`inv-tab-btn${activeTab === "reports" ? " is-active" : ""}`} onClick={() => setActiveTab("reports")}>
                        Sales Reports
                    </button>
                </div>

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading inventory...</span>
                    </div>
                ) : activeTab === "billing" ? (
                    <div className="inv-grid-2">
                        <div className="inv-card">
                            <h2 style={{ margin: "0 0 12px" }}>Select Products</h2>
                            {products.length === 0 ? (
                                <div className="ui-empty-state">
                                    <div className="ui-empty-icon"><Package size={22} /></div>
                                    <h3>No inventory products yet</h3>
                                    <button type="button" className="ui-btn ui-btn-primary" style={{ marginTop: "10px" }} onClick={() => setActiveTab("inventory")}>
                                        Add Inventory Product
                                    </button>
                                </div>
                            ) : (
                                <div className="inv-table-wrap">
                                    <table className="inv-table">
                                        <thead>
                                            <tr>
                                                <th>Product</th>
                                                <th>Price</th>
                                                <th>GST</th>
                                                <th>Stock</th>
                                                <th></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {products.map(p => (
                                                <tr key={p._id}>
                                                    <td>
                                                        <strong>{p.name}</strong>
                                                        <div style={{ fontSize: "12px", color: "var(--iv-muted)" }}>{p.sku}</div>
                                                    </td>
                                                    <td>₹{p.price.toFixed(2)}</td>
                                                    <td>{p.gstRate}%</td>
                                                    <td>
                                                        <span className={p.stock <= p.reorderLevel ? "inv-stock-low" : "inv-stock-ok"}>
                                                            {p.stock}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="ui-btn ui-btn-primary ui-btn-sm"
                                                            disabled={p.stock <= 0}
                                                            onClick={() => addProductToBill(p)}
                                                        >
                                                            <Plus size={14} />
                                                            <span>Add</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <form className="inv-card" onSubmit={handleCreateInvoice} style={{ display: "grid", gap: "12px" }}>
                            <h2 style={{ margin: 0 }}>Create GST Invoice</h2>
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Customer Name *"
                                value={customer.name}
                                onChange={(e) => setCustomer(p => ({ ...p, name: e.target.value }))}
                                required
                            />
                            <div className="inv-form-grid">
                                <input
                                    type="text"
                                    className="ui-input"
                                    placeholder="Phone"
                                    value={customer.phone}
                                    onChange={(e) => setCustomer(p => ({ ...p, phone: e.target.value }))}
                                />
                                <input
                                    type="email"
                                    className="ui-input"
                                    placeholder="Email"
                                    value={customer.email}
                                    onChange={(e) => setCustomer(p => ({ ...p, email: e.target.value }))}
                                />
                            </div>
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Address"
                                value={customer.address}
                                onChange={(e) => setCustomer(p => ({ ...p, address: e.target.value }))}
                            />

                            {billItems.length === 0 ? (
                                <p style={{ color: "var(--iv-muted)", margin: "6px 0" }}>No items added to bill yet.</p>
                            ) : (
                                <div style={{ display: "grid", gap: "8px" }}>
                                    {billItems.map(item => (
                                        <div key={item.productId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", borderBottom: "1px solid var(--iv-border)", paddingBottom: "8px" }}>
                                            <div>
                                                <strong>{item.name}</strong>
                                                <div style={{ fontSize: "12px", color: "var(--iv-muted)" }}>
                                                    ₹{item.price.toFixed(2)} + {item.gstRate}% GST
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={item.stock}
                                                    className="ui-input"
                                                    style={{ width: "70px", minHeight: "34px", padding: "4px 8px" }}
                                                    value={item.qty}
                                                    onChange={(e) => updateBillQty(item.productId, e.target.value)}
                                                />
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-danger ui-btn-sm"
                                                    onClick={() => updateBillQty(item.productId, 0)}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div>
                                <div className="inv-summary-row">
                                    <span>Subtotal</span>
                                    <span>₹{liveSubtotal.toFixed(2)}</span>
                                </div>
                                <div className="inv-summary-row">
                                    <span>GST</span>
                                    <span>₹{liveTax.toFixed(2)}</span>
                                </div>
                                <div className="inv-summary-row inv-summary-total">
                                    <span>Grand Total</span>
                                    <span>₹{liveTotal.toFixed(2)}</span>
                                </div>
                            </div>

                            <button type="submit" className="ui-btn ui-btn-primary" disabled={creatingInvoice || billItems.length === 0}>
                                <Receipt size={16} />
                                <span>{creatingInvoice ? "Generating..." : "Generate Invoice"}</span>
                            </button>
                        </form>
                    </div>
                ) : activeTab === "inventory" ? (
                    <div className="inv-grid-2">
                        <form className="inv-card" onSubmit={handleSaveProduct} style={{ display: "grid", gap: "12px" }}>
                            <h2 style={{ margin: 0 }}>{editingId ? "Edit Product" : "Add Inventory Product"}</h2>
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Product Name *"
                                value={productForm.name}
                                onChange={(e) => setProductForm(p => ({ ...p, name: e.target.value }))}
                                required
                            />
                            <input
                                type="text"
                                className="ui-input"
                                placeholder="Unique SKU (e.g. SKU-101) *"
                                value={productForm.sku}
                                onChange={(e) => setProductForm(p => ({ ...p, sku: e.target.value }))}
                                required
                            />
                            <div className="inv-form-grid">
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="ui-input"
                                    placeholder="Price (₹) *"
                                    value={productForm.price}
                                    onChange={(e) => setProductForm(p => ({ ...p, price: e.target.value }))}
                                    required
                                />
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className="ui-input"
                                    placeholder="GST % *"
                                    value={productForm.gstRate}
                                    onChange={(e) => setProductForm(p => ({ ...p, gstRate: e.target.value }))}
                                    required
                                />
                                <input
                                    type="number"
                                    min="0"
                                    className="ui-input"
                                    placeholder="Stock *"
                                    value={productForm.stock}
                                    onChange={(e) => setProductForm(p => ({ ...p, stock: e.target.value }))}
                                    required
                                />
                                <input
                                    type="number"
                                    min="0"
                                    className="ui-input"
                                    placeholder="Reorder Level *"
                                    value={productForm.reorderLevel}
                                    onChange={(e) => setProductForm(p => ({ ...p, reorderLevel: e.target.value }))}
                                    required
                                />
                            </div>
                            <div style={{ display: "flex", gap: "8px" }}>
                                <button type="submit" className="ui-btn ui-btn-primary" disabled={savingProduct}>
                                    {savingProduct ? "Saving..." : editingId ? "Update Product" : "Add Product"}
                                </button>
                                {editingId && (
                                    <button type="button" className="ui-btn ui-btn-secondary" onClick={() => { setEditingId(null); setProductForm(EMPTY_PRODUCT); }}>
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </form>

                        <div className="inv-card">
                            <h2 style={{ margin: "0 0 12px" }}>Stock List ({products.length})</h2>
                            <div className="inv-table-wrap">
                                <table className="inv-table">
                                    <thead>
                                        <tr>
                                            <th>Name / SKU</th>
                                            <th>Price</th>
                                            <th>GST</th>
                                            <th>Stock</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {products.map(p => (
                                            <tr key={p._id}>
                                                <td>
                                                    <strong>{p.name}</strong>
                                                    <div style={{ fontSize: "12px", color: "var(--iv-muted)" }}>{p.sku}</div>
                                                </td>
                                                <td>₹{p.price.toFixed(2)}</td>
                                                <td>{p.gstRate}%</td>
                                                <td>
                                                    <span className={p.stock <= p.reorderLevel ? "inv-stock-low" : "inv-stock-ok"}>
                                                        {p.stock} (min {p.reorderLevel})
                                                    </span>
                                                </td>
                                                <td>
                                                    <div style={{ display: "flex", gap: "6px" }}>
                                                        <button
                                                            type="button"
                                                            className="ui-btn ui-btn-secondary ui-btn-sm"
                                                            onClick={() => {
                                                                setEditingId(p._id);
                                                                setProductForm({
                                                                    name: p.name,
                                                                    sku: p.sku,
                                                                    price: String(p.price),
                                                                    gstRate: String(p.gstRate),
                                                                    stock: String(p.stock),
                                                                    reorderLevel: String(p.reorderLevel)
                                                                });
                                                            }}
                                                        >
                                                            <Pencil size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="ui-btn ui-btn-danger ui-btn-sm"
                                                            onClick={() => setDeleteTarget(p)}
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                ) : activeTab === "invoices" ? (
                    <div className="inv-card">
                        <h2 style={{ margin: "0 0 14px" }}>Saved GST Invoices ({invoices.length})</h2>
                        {invoices.length === 0 ? (
                            <p style={{ color: "var(--iv-muted)" }}>No invoices generated yet.</p>
                        ) : (
                            <div className="inv-table-wrap">
                                <table className="inv-table">
                                    <thead>
                                        <tr>
                                            <th>Invoice #</th>
                                            <th>Customer</th>
                                            <th>Date</th>
                                            <th>Tax</th>
                                            <th>Total</th>
                                            <th>PDF</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoices.map(inv => (
                                            <tr key={inv._id}>
                                                <td><strong>{inv.number}</strong></td>
                                                <td>{inv.customer?.name}</td>
                                                <td>{new Date(inv.createdAt).toLocaleDateString()}</td>
                                                <td>₹{inv.tax.toFixed(2)}</td>
                                                <td><strong>₹{inv.total.toFixed(2)}</strong></td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                                        onClick={() => downloadAuthorizedFile(`/inventory/invoices/${inv._id}/pdf`, `${inv.number}.pdf`)}
                                                    >
                                                        <Download size={14} />
                                                        <span>PDF</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="inv-card" style={{ display: "grid", gap: "18px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                            <h2 style={{ margin: 0 }}>Sales Reports</h2>
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                <input type="date" className="ui-input" style={{ width: "auto" }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                                <span>to</span>
                                <input type="date" className="ui-input" style={{ width: "auto" }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                    onClick={() => downloadAuthorizedFile(`/inventory/reports/sales/csv?from=${fromDate}&to=${toDate}`, "sales-report.csv")}
                                >
                                    <FileSpreadsheet size={15} />
                                    <span>Export CSV</span>
                                </button>
                            </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
                            <div className="inv-card" style={{ margin: 0 }}>
                                <span style={{ fontSize: "13px", color: "var(--iv-muted)" }}>Total Revenue</span>
                                <div style={{ fontSize: "22px", fontWeight: 700 }}>₹{salesReport.totalRevenue.toFixed(2)}</div>
                            </div>
                            <div className="inv-card" style={{ margin: 0 }}>
                                <span style={{ fontSize: "13px", color: "var(--iv-muted)" }}>Total GST</span>
                                <div style={{ fontSize: "22px", fontWeight: 700 }}>₹{salesReport.totalTax.toFixed(2)}</div>
                            </div>
                            <div className="inv-card" style={{ margin: 0 }}>
                                <span style={{ fontSize: "13px", color: "var(--iv-muted)" }}>Invoices</span>
                                <div style={{ fontSize: "22px", fontWeight: 700 }}>{salesReport.invoiceCount}</div>
                            </div>
                        </div>

                        {salesReport.daily.length === 0 ? (
                            <p style={{ color: "var(--iv-muted)" }}>No sales data in this range.</p>
                        ) : (
                            <div style={{ width: "100%", height: "260px" }}>
                                <ResponsiveContainer width="100%" height={260}>
                                    <BarChart data={salesReport.daily}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="date" />
                                        <YAxis />
                                        <Tooltip />
                                        <Bar dataKey="sales" fill="#047857" name="Sales (₹)" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                title="Delete Inventory Product?"
                message={`Delete "${deleteTarget?.name || ""}" (${deleteTarget?.sku || ""})?`}
                confirmLabel="Delete"
                loading={deleting}
                onConfirm={handleDeleteProduct}
                onCancel={() => setDeleteTarget(null)}
            />
        </TaskLayout>
    );
}

export default InventoryPage;
