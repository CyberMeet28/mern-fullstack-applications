import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import PostDetail from "./pages/PostDetail";
import CreatePost from "./pages/CreatePost";
import EditPost from "./pages/EditPost";

import { CartProvider } from "./context/CartContext";
import AdminRoute from "./components/AdminRoute";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import MyOrders from "./pages/MyOrders";
import AdminProducts from "./pages/AdminProducts";
import ExpenseDashboard from "./pages/ExpenseDashboard";

import "./App.css";
import "./Blog.css";
import "./ECommerce.css";
import "./Expense.css";

function App() {
    return (
        <CartProvider>
            <BrowserRouter>
                <Routes>
                    <Route
                        path="/"
                        element={<Navigate to="/login" />}
                    />

                    <Route path="/register" element={<Register />} />

                    <Route path="/login" element={<Login />} />

                    <Route path="/dashboard" element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    } />

                    <Route path="/blog" element={<Home />} />

                    <Route path="/blog/:id" element={<PostDetail />} />

                    <Route path="/blog/create" element={
                        <ProtectedRoute>
                            <CreatePost />
                        </ProtectedRoute>
                    } />

                    <Route path="/blog/edit/:id" element={
                        <ProtectedRoute>
                            <EditPost />
                        </ProtectedRoute>
                    } />

                    <Route path="/shop" element={<Products />} />

                    <Route path="/shop/:id" element={<ProductDetail />} />

                    <Route path="/cart" element={<Cart />} />

                    <Route path="/checkout" element={
                        <ProtectedRoute>
                            <Checkout />
                        </ProtectedRoute>
                    } />

                    <Route path="/orders" element={
                        <ProtectedRoute>
                            <MyOrders />
                        </ProtectedRoute>
                    } />

                    <Route path="/admin/products" element={
                        <AdminRoute>
                            <AdminProducts />
                        </AdminRoute>
                    } />

                    <Route path="/expenses" element={
                        <ProtectedRoute>
                            <ExpenseDashboard />
                        </ProtectedRoute>
                    } />
                </Routes>
            </BrowserRouter>
        </CartProvider>
    );
}

export default App;