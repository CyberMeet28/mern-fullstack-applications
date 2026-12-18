import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { CartProvider } from "./context/CartContext";

import Login from "./pages/Login";
import Register from "./pages/Register";
import MainHome from "./pages/MainHome";
import AuthSystemPage from "./pages/AuthSystemPage";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

import Home from "./pages/Home";
import PostDetail from "./pages/PostDetail";
import CreatePost from "./pages/CreatePost";
import EditPost from "./pages/EditPost";

import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import MyOrders from "./pages/MyOrders";
import AdminProducts from "./pages/AdminProducts";
import ExpenseDashboard from "./pages/ExpenseDashboard";
import NotesPage from "./pages/NotesPage";
import ContactsPage from "./pages/ContactsPage";
import ProfilePage from "./pages/ProfilePage";
import StudentsPage from "./pages/StudentsPage";
import ChatPage from "./pages/ChatPage";
import LibraryPage from "./pages/LibraryPage";
import FeedbackPage from "./pages/FeedbackPage";
import EventsPage from "./pages/EventsPage";
import EventDetailPage from "./pages/EventDetailPage";
import QuizPage from "./pages/QuizPage";
import JobsPage from "./pages/JobsPage";
import RecipesPage from "./pages/RecipesPage";
import RecipeDetailPage from "./pages/RecipeDetailPage";
import RecipeFormPage from "./pages/RecipeFormPage";
import MyRecipesPage from "./pages/MyRecipesPage";
import FavouriteRecipesPage from "./pages/FavouriteRecipesPage";
import ProvidersPage from "./pages/ProvidersPage";
import ProviderDetailPage from "./pages/ProviderDetailPage";
import MyAppointmentsPage from "./pages/MyAppointmentsPage";
import ProviderDashboardPage from "./pages/ProviderDashboardPage";
import ProviderSetupPage from "./pages/ProviderSetupPage";
import ShortenerPage from "./pages/ShortenerPage";
import JobPortalPage from "./pages/JobPortalPage";
import InventoryPage from "./pages/InventoryPage";
import BoardsPage from "./pages/BoardsPage";
import FoodDeliveryPage from "./pages/FoodDeliveryPage";
import SocialPage from "./pages/SocialPage";

import "./styles/design-system.css";
import "./App.css";
import "./Blog.css";
import "./ECommerce.css";
import "./Expense.css";

function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <CartProvider>
                    <BrowserRouter>
                        <Routes>
                            <Route
                                path="/"
                                element={
                                    <ProtectedRoute>
                                        <MainHome />
                                    </ProtectedRoute>
                                }
                            />

                            <Route path="/home" element={<Navigate to="/" replace />} />

                            <Route path="/register" element={<Register />} />

                            <Route path="/login" element={<Login />} />

                            <Route
                                path="/auth-system"
                                element={
                                    <ProtectedRoute>
                                        <AuthSystemPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/dashboard"
                                element={
                                    <ProtectedRoute>
                                        <Dashboard />
                                    </ProtectedRoute>
                                }
                            />

                            <Route path="/blog" element={<Home />} />

                            <Route path="/blog/:id" element={<PostDetail />} />

                            <Route
                                path="/blog/create"
                                element={
                                    <ProtectedRoute>
                                        <CreatePost />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/blog/edit/:id"
                                element={
                                    <ProtectedRoute>
                                        <EditPost />
                                    </ProtectedRoute>
                                }
                            />

                            <Route path="/shop" element={<Products />} />

                            <Route path="/shop/:id" element={<ProductDetail />} />

                            <Route path="/cart" element={<Cart />} />

                            <Route
                                path="/checkout"
                                element={
                                    <ProtectedRoute>
                                        <Checkout />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/orders"
                                element={
                                    <ProtectedRoute>
                                        <MyOrders />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/admin/products"
                                element={
                                    <AdminRoute>
                                        <AdminProducts />
                                    </AdminRoute>
                                }
                            />

                            <Route
                                path="/expenses"
                                element={
                                    <ProtectedRoute>
                                        <ExpenseDashboard />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/notes"
                                element={
                                    <ProtectedRoute>
                                        <NotesPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/contacts"
                                element={
                                    <ProtectedRoute>
                                        <ContactsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/profile"
                                element={
                                    <ProtectedRoute>
                                        <ProfilePage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/students"
                                element={
                                    <ProtectedRoute>
                                        <StudentsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/chat"
                                element={
                                    <ProtectedRoute>
                                        <ChatPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/library"
                                element={
                                    <ProtectedRoute>
                                        <LibraryPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/feedback"
                                element={
                                    <ProtectedRoute>
                                        <FeedbackPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/events"
                                element={
                                    <ProtectedRoute>
                                        <EventsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/events/:id"
                                element={
                                    <ProtectedRoute>
                                        <EventDetailPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/quiz"
                                element={
                                    <ProtectedRoute>
                                        <QuizPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/jobs"
                                element={
                                    <ProtectedRoute>
                                        <JobsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes"
                                element={
                                    <ProtectedRoute>
                                        <RecipesPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes/create"
                                element={
                                    <ProtectedRoute>
                                        <RecipeFormPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes/edit/:id"
                                element={
                                    <ProtectedRoute>
                                        <RecipeFormPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes/mine"
                                element={
                                    <ProtectedRoute>
                                        <MyRecipesPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes/favourites"
                                element={
                                    <ProtectedRoute>
                                        <FavouriteRecipesPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/recipes/:id"
                                element={
                                    <ProtectedRoute>
                                        <RecipeDetailPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments"
                                element={
                                    <ProtectedRoute>
                                        <ProvidersPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments/providers/:id"
                                element={
                                    <ProtectedRoute>
                                        <ProviderDetailPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments/mine"
                                element={
                                    <ProtectedRoute>
                                        <MyAppointmentsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments/provider"
                                element={
                                    <ProtectedRoute>
                                        <ProviderDashboardPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments/provider/setup"
                                element={
                                    <ProtectedRoute>
                                        <ProviderSetupPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/shortener"
                                element={
                                    <ProtectedRoute>
                                        <ShortenerPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/job-portal"
                                element={
                                    <ProtectedRoute>
                                        <JobPortalPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/inventory"
                                element={
                                    <ProtectedRoute>
                                        <InventoryPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/boards"
                                element={
                                    <ProtectedRoute>
                                        <BoardsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/boards/:id"
                                element={
                                    <ProtectedRoute>
                                        <BoardsPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/food-delivery"
                                element={
                                    <ProtectedRoute>
                                        <FoodDeliveryPage />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/social"
                                element={
                                    <ProtectedRoute>
                                        <SocialPage />
                                    </ProtectedRoute>
                                }
                            />
                        </Routes>
                    </BrowserRouter>
                </CartProvider>
            </ToastProvider>
        </AuthProvider>
    );
}

export default App;
