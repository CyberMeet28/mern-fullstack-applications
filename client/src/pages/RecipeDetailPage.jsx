import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
    Clock,
    Users,
    Star,
    Heart,
    Pencil,
    Trash2,
    UtensilsCrossed,
    AlertCircle
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/recipes.css";

const RECIPE_NAV = [
    { to: "/recipes", label: "Discover", end: true },
    { to: "/recipes/mine", label: "My Recipes" },
    { to: "/recipes/favourites", label: "Favourites" },
    { to: "/recipes/create", label: "Add Recipe" }
];

function RecipeDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { showToast } = useToast();

    const [recipe, setRecipe] = useState(null);
    const [ratings, setRatings] = useState([]);
    const [isFavourite, setIsFavourite] = useState(false);
    const [checkedIngredients, setCheckedIngredients] = useState({});

    const [stars, setStars] = useState(5);
    const [review, setReview] = useState("");
    const [submittingRating, setSubmittingRating] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const currentUserId = user?._id || user?.id;

    const loadDetail = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [recipeRes, ratingsRes, favRes] = await Promise.all([
                api.get(`/recipes/${id}`),
                api.get(`/recipes/${id}/ratings`),
                api.get("/users/favourites")
            ]);

            setRecipe(recipeRes.data);
            setRatings(ratingsRes.data);
            setIsFavourite(favRes.data.some(item => item._id === id));

            const myRating = ratingsRes.data.find(r => (r.userId?._id || r.userId) === currentUserId);
            if (myRating) {
                setStars(myRating.stars);
                setReview(myRating.review || "");
            }
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load recipe");
        } finally {
            setLoading(false);
        }
    }, [id, currentUserId]);

    useEffect(() => {
        loadDetail();
    }, [loadDetail]);

    const toggleIngredient = (idx) => {
        setCheckedIngredients(prev => ({ ...prev, [idx]: !prev[idx] }));
    };

    const handleToggleFavourite = async () => {
        try {
            if (isFavourite) {
                await api.delete(`/users/favourites/${id}`);
                setIsFavourite(false);
                showToast("Removed from favourites", "info");
            } else {
                await api.post(`/users/favourites/${id}`);
                setIsFavourite(true);
                showToast("Saved to favourites", "success");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update favourite", "error");
        }
    };

    const handleRatingSubmit = async (e) => {
        e.preventDefault();
        setSubmittingRating(true);
        try {
            const res = await api.put(`/recipes/${id}/rating`, { stars, review });
            setRecipe(prev => ({
                ...prev,
                avgRating: res.data.avgRating,
                ratingCount: res.data.ratingCount
            }));
            const ratingsRes = await api.get(`/recipes/${id}/ratings`);
            setRatings(ratingsRes.data);
            showToast("Rating saved", "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to submit rating", "error");
        } finally {
            setSubmittingRating(false);
        }
    };

    const handleDeleteRecipe = async () => {
        setDeleting(true);
        try {
            await api.delete(`/recipes/${id}`);
            showToast("Recipe deleted", "success");
            navigate("/recipes");
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete recipe", "error");
        } finally {
            setDeleting(false);
            setConfirmDeleteOpen(false);
        }
    };

    const isAuthor = recipe && currentUserId && (recipe.authorId?._id || recipe.authorId) === currentUserId;

    return (
        <TaskLayout
            taskNumber="17"
            title="Recipe Details"
            navItems={RECIPE_NAV}
        >
            <div className="recipe-workspace recipe-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading recipe...</span>
                    </div>
                ) : error || !recipe ? (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{error || "Recipe not found"}</span>
                    </div>
                ) : (
                    <>
                        <section className="recipe-detail-hero ui-page-enter">
                            <div className="recipe-detail-media">
                                {recipe.image ? (
                                    <img src={recipe.image} alt={recipe.title} />
                                ) : (
                                    <div className="recipe-image-fallback">
                                        <UtensilsCrossed size={36} strokeWidth={1.6} />
                                        <span>No Photo</span>
                                    </div>
                                )}
                            </div>

                            <div className="recipe-detail-info">
                                <div className="recipe-card-meta-top">
                                    <span className="recipe-category-tag">{recipe.category}</span>
                                    <span className="recipe-rating-inline">
                                        <Star size={16} className="recipe-star-filled" aria-hidden="true" />
                                        {recipe.ratingCount > 0 ? (
                                            <span>{Number(recipe.avgRating).toFixed(1)} ({recipe.ratingCount} reviews)</span>
                                        ) : (
                                            <span>Not rated yet</span>
                                        )}
                                    </span>
                                </div>

                                <h1 className="recipe-detail-title">{recipe.title}</h1>
                                <p className="recipe-detail-desc">
                                    {recipe.description || "No description provided."}
                                </p>
                                <p style={{ margin: 0, fontSize: "13.5px", color: "var(--rc-muted)" }}>
                                    Published by <strong>{recipe.authorId?.name || "Chef"}</strong>
                                </p>

                                <div className="recipe-stats-row">
                                    <span className="recipe-stat-item">
                                        <Clock size={15} aria-hidden="true" />
                                        <span>Prep: {recipe.preparationTime} min</span>
                                    </span>
                                    <span className="recipe-stat-item">
                                        <Clock size={15} aria-hidden="true" />
                                        <span>Cook: {recipe.cookingTime} min</span>
                                    </span>
                                    <span className="recipe-stat-item">
                                        <Users size={15} aria-hidden="true" />
                                        <span>Servings: {recipe.servings}</span>
                                    </span>
                                </div>

                                <div className="recipe-detail-actions">
                                    <button
                                        type="button"
                                        className={`ui-btn ${isFavourite ? "ui-btn-primary" : "ui-btn-secondary"}`}
                                        onClick={handleToggleFavourite}
                                    >
                                        <Heart
                                            size={16}
                                            fill={isFavourite ? "currentColor" : "none"}
                                            aria-hidden="true"
                                        />
                                        <span>{isFavourite ? "Saved in Favourites" : "Save to Favourites"}</span>
                                    </button>

                                    {isAuthor && (
                                        <>
                                            <Link to={`/recipes/edit/${recipe._id}`} className="ui-btn ui-btn-secondary">
                                                <Pencil size={15} aria-hidden="true" />
                                                <span>Edit</span>
                                            </Link>
                                            <button
                                                type="button"
                                                className="ui-btn ui-btn-danger"
                                                onClick={() => setConfirmDeleteOpen(true)}
                                            >
                                                <Trash2 size={15} aria-hidden="true" />
                                                <span>Delete</span>
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </section>

                        <div className="recipe-two-col">
                            <section className="recipe-panel">
                                <h2>Ingredients</h2>
                                <ul className="recipe-ingredient-list">
                                    {recipe.ingredients.map((item, idx) => (
                                        <li
                                            key={idx}
                                            className={`recipe-ingredient-item${checkedIngredients[idx] ? " is-checked" : ""}`}
                                        >
                                            <label>
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(checkedIngredients[idx])}
                                                    onChange={() => toggleIngredient(idx)}
                                                />
                                                <span>{item}</span>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            </section>

                            <section className="recipe-panel">
                                <h2>Cooking Instructions</h2>
                                <ol className="recipe-steps-list">
                                    {recipe.steps.map((step, idx) => (
                                        <li key={idx} className="recipe-step-item">
                                            <span className="recipe-step-num">{idx + 1}</span>
                                            <span>{step}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        </div>

                        <section className="recipe-panel" aria-label="Ratings and reviews">
                            <h2>Rate & Review</h2>

                            <form onSubmit={handleRatingSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                <div className="recipe-star-picker" role="group" aria-label="Select star rating">
                                    {[1, 2, 3, 4, 5].map(val => (
                                        <button
                                            key={val}
                                            type="button"
                                            className={`recipe-star-btn${val <= stars ? " is-active" : ""}`}
                                            onClick={() => setStars(val)}
                                            aria-label={`${val} star${val > 1 ? "s" : ""}`}
                                        >
                                            <Star
                                                size={24}
                                                fill={val <= stars ? "currentColor" : "none"}
                                            />
                                        </button>
                                    ))}
                                </div>

                                <textarea
                                    className="ui-textarea"
                                    placeholder="Share your cooking notes or review (optional)..."
                                    value={review}
                                    onChange={(e) => setReview(e.target.value)}
                                    maxLength={800}
                                />

                                <div>
                                    <button
                                        type="submit"
                                        className="ui-btn ui-btn-primary"
                                        disabled={submittingRating}
                                    >
                                        {submittingRating ? "Saving..." : "Submit Rating"}
                                    </button>
                                </div>
                            </form>

                            <div className="recipe-review-list">
                                {ratings.length === 0 ? (
                                    <p style={{ color: "var(--rc-muted)", margin: 0 }}>No reviews yet.</p>
                                ) : (
                                    ratings.map(item => (
                                        <div key={item._id} className="recipe-review-item">
                                            <div className="recipe-review-head">
                                                <strong>{item.userId?.name || "User"}</strong>
                                                <span className="recipe-rating-inline">
                                                    <Star size={14} className="recipe-star-filled" aria-hidden="true" />
                                                    <span>{item.stars} / 5</span>
                                                </span>
                                            </div>
                                            {item.review && <p style={{ margin: 0 }}>{item.review}</p>}
                                        </div>
                                    ))
                                )}
                            </div>
                        </section>
                    </>
                )}
            </div>

            <ConfirmDialog
                open={confirmDeleteOpen}
                title="Delete Recipe?"
                message="This will permanently delete the recipe, its ratings, and remove it from favourites."
                confirmLabel="Delete Recipe"
                loading={deleting}
                onConfirm={handleDeleteRecipe}
                onCancel={() => setConfirmDeleteOpen(false)}
            />
        </TaskLayout>
    );
}

export default RecipeDetailPage;
