import { useState, useEffect, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import {
    Utensils,
    MapPin,
    ShoppingBag,
    Truck,
    Store,
    Star,
    Navigation
} from "lucide-react";
import api, { SERVER_URL } from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import FoodLiveMap from "../components/FoodLiveMap";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/foodDelivery.css";

const ORDER_STEPS = ["Placed", "Accepted", "Preparing", "Picked Up", "Delivered"];

function FoodDeliveryPage() {
    const { token, user } = useAuth();
    const { showToast } = useToast();

    const [roleView, setRoleView] = useState("customer"); // customer | restaurant | rider

    // Customer state
    const [coords, setCoords] = useState({ lat: "", lng: "" });
    const [restaurants, setRestaurants] = useState([]);
    const [selectedRest, setSelectedRest] = useState(null);
    const [cart, setCart] = useState([]);
    const [deliveryAddress, setDeliveryAddress] = useState("");
    const [myOrders, setMyOrders] = useState([]);
    const [trackingOrder, setTrackingOrder] = useState(null);
    const [riderCoords, setRiderCoords] = useState(null);
    const [ratingInput, setRatingInput] = useState({});

    // Restaurant owner state
    const [myRestaurant, setMyRestaurant] = useState(null);
    const [restForm, setRestForm] = useState({ name: "", cuisine: "", address: "", lat: "23.0225", lng: "72.5714" });
    const [menuForm, setMenuForm] = useState({ name: "", price: "", description: "" });
    const [restOrders, setRestOrders] = useState([]);

    // Rider state
    const [myRider, setMyRider] = useState(null);
    const [riderForm, setRiderForm] = useState({ name: user?.name || "", phone: "", lat: "23.0225", lng: "72.5714" });
    const [riderOrders, setRiderOrders] = useState([]);

    const socketRef = useRef(null);

    const loadRestaurants = useCallback(async () => {
        try {
            const params = {};
            if (coords.lat && coords.lng) {
                params.lat = coords.lat;
                params.lng = coords.lng;
            }
            const res = await api.get("/food/restaurants/nearby", { params });
            setRestaurants(res.data);
            setSelectedRest(prev => {
                if (prev && res.data.some(r => r._id === prev._id)) {
                    return res.data.find(r => r._id === prev._id);
                }
                return res.data[0] || null;
            });
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load restaurants", "error");
        }
    }, [coords, showToast]);

    const loadMyOrders = useCallback(async () => {
        try {
            const res = await api.get("/food/orders/mine");
            setMyOrders(res.data);
            setTrackingOrder(prev => {
                if (!prev) return res.data[0] || null;
                return res.data.find(o => o._id === prev._id) || res.data[0] || null;
            });
        } catch {
            // Non-blocking
        }
    }, []);

    const loadRestaurantOwnerData = useCallback(async () => {
        try {
            const res = await api.get("/food/restaurants/me");
            setMyRestaurant(res.data);
            setRestForm({
                name: res.data.name,
                cuisine: res.data.cuisine,
                address: res.data.address || "",
                lng: String(res.data.location?.coordinates?.[0] ?? 72.5714),
                lat: String(res.data.location?.coordinates?.[1] ?? 23.0225)
            });
            const ordRes = await api.get("/food/restaurants/me/orders");
            setRestOrders(ordRes.data);
        } catch {
            setMyRestaurant(null);
        }
    }, []);

    const loadRiderData = useCallback(async () => {
        try {
            const res = await api.get("/food/riders/me");
            setMyRider(res.data);
            setRiderForm({
                name: res.data.name,
                phone: res.data.phone || "",
                lng: String(res.data.location?.coordinates?.[0] ?? 72.5714),
                lat: String(res.data.location?.coordinates?.[1] ?? 23.0225)
            });
            const ordRes = await api.get("/food/riders/me/orders");
            setRiderOrders(ordRes.data);
        } catch {
            setMyRider(null);
        }
    }, []);

    useEffect(() => {
        if (roleView === "customer") {
            loadRestaurants();
            loadMyOrders();
        } else if (roleView === "restaurant") {
            loadRestaurantOwnerData();
        } else {
            loadRiderData();
        }
    }, [roleView, loadRestaurants, loadMyOrders, loadRestaurantOwnerData, loadRiderData]);

    // Real-time Socket.IO tracking for selected customer order
    useEffect(() => {
        if (!token || !trackingOrder?._id) return;

        const socket = io(SERVER_URL, { auth: { token }, transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
            socket.emit("food:join", { orderId: trackingOrder._id });
        });

        socket.on("orderUpdate", (updated) => {
            if (updated?._id === trackingOrder._id) {
                setTrackingOrder(updated);
                setMyOrders(prev => prev.map(o => (o._id === updated._id ? updated : o)));
                if (updated.riderId?.location?.coordinates) {
                    setRiderCoords(updated.riderId.location.coordinates);
                }
            }
        });

        socket.on("riderLocation", (payload) => {
            if (payload?.orderId === trackingOrder._id && Array.isArray(payload.coordinates)) {
                setRiderCoords(payload.coordinates);
            }
        });

        return () => {
            socket.off("orderUpdate");
            socket.off("riderLocation");
            socket.disconnect();
            socketRef.current = null;
        };
    }, [token, trackingOrder?._id]);

    const useBrowserLocation = () => {
        if (!navigator.geolocation) {
            showToast("Geolocation is not supported by your browser", "error");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setCoords({
                    lat: pos.coords.latitude.toFixed(5),
                    lng: pos.coords.longitude.toFixed(5)
                });
                showToast("Location updated for nearby search", "success");
            },
            () => {
                showToast("Location permission denied; showing all restaurants", "info");
            }
        );
    };

    const addToCart = (item) => {
        setCart(prev => {
            const existing = prev.find(c => c.menuItemId === item._id);
            if (existing) {
                return prev.map(c => (c.menuItemId === item._id ? { ...c, qty: c.qty + 1 } : c));
            }
            return [...prev, { menuItemId: item._id, name: item.name, price: item.price, qty: 1 }];
        });
    };

    const placeOrder = async (e) => {
        e.preventDefault();
        if (!selectedRest || cart.length === 0) return;
        try {
            const res = await api.post("/food/orders", {
                restaurantId: selectedRest._id,
                items: cart.map(c => ({ menuItemId: c.menuItemId, qty: c.qty })),
                deliveryAddress
            });
            setCart([]);
            setDeliveryAddress("");
            setTrackingOrder(res.data);
            showToast("Order placed!", "success");
            await loadMyOrders();
        } catch (err) {
            showToast(err.response?.data?.message || "Order failed", "error");
        }
    };

    const submitRating = async (orderId) => {
        const stars = Number(ratingInput[orderId] || 5);
        try {
            await api.post(`/food/orders/${orderId}/rating`, { rating: stars });
            showToast("Rating submitted!", "success");
            await loadMyOrders();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not submit rating", "error");
        }
    };

    const saveRestaurant = async (e) => {
        e.preventDefault();
        try {
            await api.post("/food/restaurants", restForm);
            showToast("Restaurant saved", "success");
            await loadRestaurantOwnerData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save restaurant", "error");
        }
    };

    const addMenuItem = async (e) => {
        e.preventDefault();
        try {
            await api.post("/food/restaurants/me/menu", {
                name: menuForm.name,
                price: Number(menuForm.price),
                description: menuForm.description
            });
            setMenuForm({ name: "", price: "", description: "" });
            showToast("Menu item added", "success");
            await loadRestaurantOwnerData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add menu item", "error");
        }
    };

    const advanceOrderStatus = async (orderId, nextStatus) => {
        try {
            await api.patch(`/food/orders/${orderId}/status`, { status: nextStatus });
            showToast(`Order marked ${nextStatus}`, "success");
            if (roleView === "restaurant") await loadRestaurantOwnerData();
            if (roleView === "rider") await loadRiderData();
        } catch (err) {
            showToast(err.response?.data?.message || "Status update failed", "error");
        }
    };

    const saveRiderProfile = async (e) => {
        e.preventDefault();
        try {
            await api.post("/food/riders", riderForm);
            showToast("Delivery partner profile saved", "success");
            await loadRiderData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save rider profile", "error");
        }
    };

    const toggleRiderAvailability = async () => {
        if (!myRider) return;
        try {
            await api.patch("/food/riders/me/availability", { available: !myRider.available });
            await loadRiderData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to update availability", "error");
        }
    };

    const shareRiderLocation = () => {
        if (!navigator.geolocation) {
            showToast("Geolocation unavailable", "error");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    await api.patch("/food/riders/me/location", {
                        lat: pos.coords.latitude,
                        lng: pos.coords.longitude
                    });
                    showToast("Live location shared with active order", "success");
                } catch (err) {
                    showToast(err.response?.data?.message || "Could not share location", "error");
                }
            },
            () => showToast("Location permission denied", "error")
        );
    };

    const cartTotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

    return (
        <TaskLayout
            taskNumber="23"
            title="Food Delivery App"
            subtitle="Geospatial restaurant discovery, menu ordering, atomic rider assignment, and live tracking."
        >
            <div className="fd-workspace fd-shell">
                <div className="fd-mode-bar">
                    <div className="fd-mode-tabs">
                        <button type="button" className={`fd-mode-btn${roleView === "customer" ? " is-active" : ""}`} onClick={() => setRoleView("customer")}>
                            <ShoppingBag size={14} style={{ verticalAlign: "middle", marginRight: "5px" }} />
                            Customer
                        </button>
                        <button type="button" className={`fd-mode-btn${roleView === "restaurant" ? " is-active" : ""}`} onClick={() => setRoleView("restaurant")}>
                            <Store size={14} style={{ verticalAlign: "middle", marginRight: "5px" }} />
                            Restaurant Owner
                        </button>
                        <button type="button" className={`fd-mode-btn${roleView === "rider" ? " is-active" : ""}`} onClick={() => setRoleView("rider")}>
                            <Truck size={14} style={{ verticalAlign: "middle", marginRight: "5px" }} />
                            Delivery Partner
                        </button>
                    </div>

                    {roleView === "customer" && (
                        <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={useBrowserLocation}>
                            <MapPin size={14} />
                            <span>{coords.lat ? `Near ${coords.lat}, ${coords.lng}` : "Use My Location"}</span>
                        </button>
                    )}
                </div>

                {roleView === "customer" && (
                    <>
                        {restaurants.length === 0 ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon"><Utensils size={22} /></div>
                                <h3>No restaurants available yet</h3>
                                <p>Switch to Restaurant Owner mode to register a restaurant and add menu items.</p>
                            </div>
                        ) : (
                            <div className="fd-grid">
                                <div className="fd-card">
                                    <h2 style={{ margin: "0 0 12px" }}>Restaurants ({restaurants.length})</h2>
                                    {restaurants.map(r => (
                                        <div
                                            key={r._id}
                                            className={`fd-rest-card${selectedRest?._id === r._id ? " is-selected" : ""}`}
                                            onClick={() => { setSelectedRest(r); setCart([]); }}
                                        >
                                            <strong>{r.name}</strong>
                                            <div style={{ fontSize: "13px", color: "var(--fd-muted)" }}>
                                                {r.cuisine} · {r.address || "Local"}
                                            </div>
                                        </div>
                                    ))}

                                    {selectedRest && (
                                        <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--fd-border)" }}>
                                            <h3 style={{ margin: "0 0 10px" }}>Menu — {selectedRest.name}</h3>
                                            {selectedRest.menu.length === 0 ? (
                                                <p style={{ color: "var(--fd-muted)" }}>No menu items yet.</p>
                                            ) : (
                                                selectedRest.menu.map(item => (
                                                    <div key={item._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--fd-border)" }}>
                                                        <div>
                                                            <strong>{item.name}</strong>
                                                            <div style={{ fontSize: "13px", color: "var(--fd-muted)" }}>₹{item.price}</div>
                                                        </div>
                                                        <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => addToCart(item)}>
                                                            Add
                                                        </button>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: "grid", gap: "16px" }}>
                                    <form className="fd-card" onSubmit={placeOrder} style={{ display: "grid", gap: "10px" }}>
                                        <h2 style={{ margin: 0 }}>Your Cart ({cart.length})</h2>
                                        {cart.map(c => (
                                            <div key={c.menuItemId} style={{ display: "flex", justifyContent: "space-between" }}>
                                                <span>{c.name} × {c.qty}</span>
                                                <strong>₹{(c.price * c.qty).toFixed(2)}</strong>
                                            </div>
                                        ))}
                                        <input
                                            type="text"
                                            className="ui-input"
                                            placeholder="Delivery Address *"
                                            value={deliveryAddress}
                                            onChange={(e) => setDeliveryAddress(e.target.value)}
                                            required
                                        />
                                        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                                            <span>Total</span>
                                            <span>₹{cartTotal.toFixed(2)}</span>
                                        </div>
                                        <button type="submit" className="ui-btn ui-btn-primary" disabled={cart.length === 0}>
                                            Place Order
                                        </button>
                                    </form>

                                    <div className="fd-card">
                                        <h2 style={{ margin: "0 0 10px" }}>My Orders & Live Tracking</h2>
                                        {myOrders.length === 0 ? (
                                            <p style={{ color: "var(--fd-muted)" }}>No orders placed yet.</p>
                                        ) : (
                                            myOrders.map(ord => (
                                                <div key={ord._id} style={{ border: "1px solid var(--fd-border)", borderRadius: "8px", padding: "12px", marginBottom: "10px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                        <strong>{ord.restaurantId?.name}</strong>
                                                        <strong>₹{ord.total}</strong>
                                                    </div>
                                                    <div className="fd-timeline">
                                                        {ORDER_STEPS.map(st => {
                                                            const active = ORDER_STEPS.indexOf(ord.status) >= ORDER_STEPS.indexOf(st);
                                                            return (
                                                                <span key={st} className={`fd-step-pill${active ? " is-done" : ""}`}>
                                                                    {st}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                    {ord.riderId && (
                                                        <div style={{ fontSize: "12.5px", color: "var(--fd-muted)" }}>
                                                            Rider: {ord.riderId.name} ({ord.riderId.phone})
                                                        </div>
                                                    )}
                                                    <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                                                        <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => { setTrackingOrder(ord); setRiderCoords(ord.riderId?.location?.coordinates || null); }}>
                                                            Track on Map
                                                        </button>
                                                        {ord.status === "Delivered" && !ord.rating && (
                                                            <>
                                                                <select
                                                                    className="ui-select"
                                                                    style={{ width: "auto", minHeight: "34px" }}
                                                                    value={ratingInput[ord._id] || 5}
                                                                    onChange={(e) => setRatingInput(p => ({ ...p, [ord._id]: e.target.value }))}
                                                                >
                                                                    {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} ★</option>)}
                                                                </select>
                                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => submitRating(ord._id)}>
                                                                    <Star size={13} /> Rate
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            ))
                                        )}

                                        {trackingOrder && (
                                            <FoodLiveMap
                                                restaurantCoords={trackingOrder.restaurantId?.location?.coordinates}
                                                riderCoords={riderCoords}
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {roleView === "restaurant" && (
                    <div className="fd-grid">
                        <div style={{ display: "grid", gap: "16px" }}>
                            <form className="fd-card" onSubmit={saveRestaurant} style={{ display: "grid", gap: "10px" }}>
                                <h2 style={{ margin: 0 }}>Restaurant Profile</h2>
                                <input type="text" className="ui-input" placeholder="Restaurant Name *" value={restForm.name} onChange={(e) => setRestForm(p => ({ ...p, name: e.target.value }))} required />
                                <input type="text" className="ui-input" placeholder="Cuisine" value={restForm.cuisine} onChange={(e) => setRestForm(p => ({ ...p, cuisine: e.target.value }))} />
                                <input type="text" className="ui-input" placeholder="Address" value={restForm.address} onChange={(e) => setRestForm(p => ({ ...p, address: e.target.value }))} />
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                                    <input type="text" className="ui-input" placeholder="Latitude" value={restForm.lat} onChange={(e) => setRestForm(p => ({ ...p, lat: e.target.value }))} />
                                    <input type="text" className="ui-input" placeholder="Longitude" value={restForm.lng} onChange={(e) => setRestForm(p => ({ ...p, lng: e.target.value }))} />
                                </div>
                                <button type="submit" className="ui-btn ui-btn-primary">Save Restaurant</button>
                            </form>

                            {myRestaurant && (
                                <form className="fd-card" onSubmit={addMenuItem} style={{ display: "grid", gap: "10px" }}>
                                    <h2 style={{ margin: 0 }}>Add Menu Item</h2>
                                    <input type="text" className="ui-input" placeholder="Dish Name *" value={menuForm.name} onChange={(e) => setMenuForm(p => ({ ...p, name: e.target.value }))} required />
                                    <input type="number" min="1" className="ui-input" placeholder="Price (₹) *" value={menuForm.price} onChange={(e) => setMenuForm(p => ({ ...p, price: e.target.value }))} required />
                                    <input type="text" className="ui-input" placeholder="Description" value={menuForm.description} onChange={(e) => setMenuForm(p => ({ ...p, description: e.target.value }))} />
                                    <button type="submit" className="ui-btn ui-btn-primary">Add to Menu</button>
                                </form>
                            )}
                        </div>

                        <div className="fd-card">
                            <h2 style={{ margin: "0 0 12px" }}>Incoming Orders ({restOrders.length})</h2>
                            {restOrders.length === 0 ? (
                                <p style={{ color: "var(--fd-muted)" }}>No orders yet.</p>
                            ) : (
                                restOrders.map(ord => (
                                    <div key={ord._id} style={{ border: "1px solid var(--fd-border)", borderRadius: "8px", padding: "12px", marginBottom: "10px" }}>
                                        <div><strong>{ord.customerId?.name}</strong> — ₹{ord.total} ({ord.status})</div>
                                        <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                                            {ord.status === "Placed" && (
                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => advanceOrderStatus(ord._id, "Accepted")}>
                                                    Accept
                                                </button>
                                            )}
                                            {ord.status === "Accepted" && (
                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => advanceOrderStatus(ord._id, "Preparing")}>
                                                    Start Preparing & Assign Rider
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {roleView === "rider" && (
                    <div className="fd-grid">
                        <form className="fd-card" onSubmit={saveRiderProfile} style={{ display: "grid", gap: "10px" }}>
                            <h2 style={{ margin: 0 }}>Delivery Partner Profile</h2>
                            <input type="text" className="ui-input" placeholder="Your Name *" value={riderForm.name} onChange={(e) => setRiderForm(p => ({ ...p, name: e.target.value }))} required />
                            <input type="text" className="ui-input" placeholder="Phone" value={riderForm.phone} onChange={(e) => setRiderForm(p => ({ ...p, phone: e.target.value }))} />
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                <button type="submit" className="ui-btn ui-btn-primary">Save Rider Profile</button>
                                {myRider && (
                                    <>
                                        <button type="button" className="ui-btn ui-btn-secondary" onClick={toggleRiderAvailability}>
                                            {myRider.available ? "Set Offline" : "Set Available"}
                                        </button>
                                        <button type="button" className="ui-btn ui-btn-secondary" onClick={shareRiderLocation}>
                                            <Navigation size={14} /> Share GPS Location
                                        </button>
                                    </>
                                )}
                            </div>
                        </form>

                        <div className="fd-card">
                            <h2 style={{ margin: "0 0 12px" }}>Assigned Deliveries ({riderOrders.length})</h2>
                            {riderOrders.length === 0 ? (
                                <p style={{ color: "var(--fd-muted)" }}>No deliveries assigned yet.</p>
                            ) : (
                                riderOrders.map(ord => (
                                    <div key={ord._id} style={{ border: "1px solid var(--fd-border)", borderRadius: "8px", padding: "12px", marginBottom: "10px" }}>
                                        <div><strong>{ord.restaurantId?.name}</strong> → {ord.customerId?.name}</div>
                                        <div style={{ fontSize: "13px", color: "var(--fd-muted)" }}>Status: {ord.status} · Total: ₹{ord.total}</div>
                                        <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                                            {ord.status === "Preparing" && (
                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => advanceOrderStatus(ord._id, "Picked Up")}>
                                                    Mark Picked Up
                                                </button>
                                            )}
                                            {ord.status === "Picked Up" && (
                                                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => advanceOrderStatus(ord._id, "Delivered")}>
                                                    Mark Delivered
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default FoodDeliveryPage;
