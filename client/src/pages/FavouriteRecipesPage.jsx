import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Heart, UtensilsCrossed } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/recipes.css";

const RECIPE_NAV = [
    { to: "/recipes", label: "Discover", end: true },
    { to: "/recipes/mine", label: "My Recipes" },
    { to: "/recipes/favourites", label: "Favourites" },
    { to: "/recipes/create", label: "Add Recipe" }
];

function FavouriteRecipesPage() {
    const { showToast } = useToast();
    const [favourites, setFavourites] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadFavourites = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get("/users/favourites");
            setFavourites(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load favourites", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadFavourites();
    }, [loadFavourites]);

    const handleRemove = async (recipeId) => {
        try {
            await api.delete(`/users/favourites/${recipeId}`);
            setFavourites(prev => prev.filter(r => r._id !== recipeId));
            showToast("Removed from favourites", "info");
        } catch (err) {
            showToast(err.response?.data?.message || "Could not remove favourite", "error");
        }
    };

    return (
        <TaskLayout taskNumber="17" title="Favourite Recipes" navItems={RECIPE_NAV}>
            <div className="recipe-workspace recipe-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading favourites...</span>
                    </div>
                ) : favourites.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <Heart size={22} strokeWidth={1.8} />
                        </div>
                        <h3>No saved favourites yet</h3>
                        <Link to="/recipes" className="ui-btn ui-btn-primary" style={{ marginTop: "12px" }}>
                            Browse Recipes
                        </Link>
                    </div>
                ) : (
                    <div className="recipe-grid">
                        {favourites.map((recipe, idx) => (
                            <article key={recipe._id} className="recipe-card" style={{ "--stagger-index": idx }}>
                                <div className="recipe-card-media">
                                    <Link to={`/recipes/${recipe._id}`}>
                                        {recipe.image ? (
                                            <img src={recipe.image} alt={recipe.title} />
                                        ) : (
                                            <div className="recipe-image-fallback">
                                                <UtensilsCrossed size={26} />
                                                <span>No Photo</span>
                                            </div>
                                        )}
                                    </Link>
                                </div>
                                <div className="recipe-card-body">
                                    <span className="recipe-category-tag" style={{ width: "fit-content" }}>
                                        {recipe.category}
                                    </span>
                                    <h3 className="recipe-card-title">
                                        <Link to={`/recipes/${recipe._id}`}>{recipe.title}</Link>
                                    </h3>
                                    <div className="recipe-card-footer">
                                        <span>By {recipe.authorId?.name || "Chef"}</span>
                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-secondary ui-btn-sm"
                                            onClick={() => handleRemove(recipe._id)}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default FavouriteRecipesPage;
