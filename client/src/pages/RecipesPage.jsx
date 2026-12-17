import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
    Search,
    Clock,
    Star,
    Heart,
    UtensilsCrossed,
    Plus,
    AlertCircle
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/recipes.css";

const CATEGORIES = ["All", "Breakfast", "Main Course", "Dessert", "Snacks", "Beverages"];

const RECIPE_NAV = [
    { to: "/recipes", label: "Discover", end: true },
    { to: "/recipes/mine", label: "My Recipes" },
    { to: "/recipes/favourites", label: "Favourites" },
    { to: "/recipes/create", label: "Add Recipe" }
];

function RecipesPage() {
    const { showToast } = useToast();

    const [recipes, setRecipes] = useState([]);
    const [favouriteIds, setFavouriteIds] = useState([]);
    const [search, setSearch] = useState("");
    const [ingredient, setIngredient] = useState("");
    const [category, setCategory] = useState("All");
    const [sort, setSort] = useState("latest");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadFavourites = useCallback(async () => {
        try {
            const res = await api.get("/users/favourites");
            setFavouriteIds(res.data.map(item => item._id));
        } catch {
            // Non-blocking
        }
    }, []);

    const loadRecipes = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const res = await api.get("/recipes", {
                params: {
                    search: search.trim(),
                    ingredient: ingredient.trim(),
                    category,
                    sort,
                    page,
                    limit: 9
                }
            });
            setRecipes(res.data.recipes);
            setTotalPages(res.data.totalPages || 1);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load recipes");
        } finally {
            setLoading(false);
        }
    }, [search, ingredient, category, sort, page]);

    useEffect(() => {
        loadFavourites();
    }, [loadFavourites]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadRecipes();
        }, 250);
        return () => clearTimeout(timer);
    }, [loadRecipes]);

    const toggleFavourite = async (recipeId) => {
        const isSaved = favouriteIds.includes(recipeId);
        try {
            if (isSaved) {
                const res = await api.delete(`/users/favourites/${recipeId}`);
                setFavouriteIds(res.data.favourites);
                showToast("Removed from favourites", "info");
            } else {
                const res = await api.post(`/users/favourites/${recipeId}`);
                setFavouriteIds(res.data.favourites);
                showToast("Saved to favourites", "success");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update favourites", "error");
        }
    };

    return (
        <TaskLayout
            taskNumber="17"
            title="Recipe Sharing App"
            subtitle="Discover community recipes, search by title or ingredient, rate dishes, and save favourites."
            navItems={RECIPE_NAV}
        >
            <div className="recipe-workspace recipe-shell">
                <section className="recipe-toolbar-card" aria-label="Search and filter recipes">
                    <div className="recipe-search-row">
                        <div className="recipe-search-box">
                            <Search size={16} className="recipe-search-icon" aria-hidden="true" />
                            <input
                                type="text"
                                className="ui-input recipe-search-input"
                                placeholder="Search by recipe title..."
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <div className="recipe-search-box">
                            <Search size={16} className="recipe-search-icon" aria-hidden="true" />
                            <input
                                type="text"
                                className="ui-input recipe-search-input"
                                placeholder="Search by ingredient..."
                                value={ingredient}
                                onChange={(e) => {
                                    setIngredient(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <select
                            className="ui-select"
                            aria-label="Sort recipes"
                            value={sort}
                            onChange={(e) => {
                                setSort(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="latest">Latest Recipes</option>
                            <option value="highest_rated">Highest Rated</option>
                            <option value="most_reviewed">Most Reviewed</option>
                        </select>

                        <Link to="/recipes/create" className="ui-btn ui-btn-primary">
                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Add Recipe</span>
                        </Link>
                    </div>

                    <div className="recipe-category-pills" role="group" aria-label="Filter by category">
                        {CATEGORIES.map(cat => (
                            <button
                                key={cat}
                                type="button"
                                className={`recipe-pill-btn${category === cat ? " is-active" : ""}`}
                                onClick={() => {
                                    setCategory(cat);
                                    setPage(1);
                                }}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </section>

                {error && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading recipes...</span>
                    </div>
                ) : recipes.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <UtensilsCrossed size={22} strokeWidth={1.8} />
                        </div>
                        <h3>No recipes found</h3>
                        <p>Be the first to share a recipe with the community.</p>
                        <Link to="/recipes/create" className="ui-btn ui-btn-primary" style={{ marginTop: "12px" }}>
                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Create Your First Recipe</span>
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="recipe-grid">
                            {recipes.map((recipe, idx) => {
                                const isSaved = favouriteIds.includes(recipe._id);
                                return (
                                    <article
                                        key={recipe._id}
                                        className="recipe-card"
                                        style={{ "--stagger-index": idx }}
                                    >
                                        <div className="recipe-card-media">
                                            <Link to={`/recipes/${recipe._id}`}>
                                                {recipe.image ? (
                                                    <img src={recipe.image} alt={recipe.title} />
                                                ) : (
                                                    <div className="recipe-image-fallback">
                                                        <UtensilsCrossed size={26} strokeWidth={1.6} />
                                                        <span>No Photo</span>
                                                    </div>
                                                )}
                                            </Link>

                                            <button
                                                type="button"
                                                className={`recipe-fav-float${isSaved ? " is-saved" : ""}`}
                                                onClick={() => toggleFavourite(recipe._id)}
                                                aria-label={isSaved ? "Remove from favourites" : "Save to favourites"}
                                                aria-pressed={isSaved}
                                            >
                                                <Heart
                                                    size={17}
                                                    strokeWidth={2}
                                                    fill={isSaved ? "currentColor" : "none"}
                                                />
                                            </button>
                                        </div>

                                        <div className="recipe-card-body">
                                            <div className="recipe-card-meta-top">
                                                <span className="recipe-category-tag">{recipe.category}</span>
                                                <span className="recipe-time-tag">
                                                    <Clock size={14} aria-hidden="true" />
                                                    <span>{recipe.cookingTime} min</span>
                                                </span>
                                            </div>

                                            <h3 className="recipe-card-title">
                                                <Link to={`/recipes/${recipe._id}`}>{recipe.title}</Link>
                                            </h3>

                                            <div className="recipe-card-footer">
                                                <span>By {recipe.authorId?.name || "Chef"}</span>
                                                <span className="recipe-rating-inline">
                                                    <Star size={14} className="recipe-star-filled" aria-hidden="true" />
                                                    {recipe.ratingCount > 0 ? (
                                                        <span>
                                                            {Number(recipe.avgRating).toFixed(1)} ({recipe.ratingCount})
                                                        </span>
                                                    ) : (
                                                        <span>No ratings</span>
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        {totalPages > 1 && (
                            <div className="recipe-pagination">
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                    disabled={page <= 1}
                                    onClick={() => setPage(p => p - 1)}
                                >
                                    Previous
                                </button>
                                <span>Page {page} of {totalPages}</span>
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                    disabled={page >= totalPages}
                                    onClick={() => setPage(p => p + 1)}
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </TaskLayout>
    );
}

export default RecipesPage;
