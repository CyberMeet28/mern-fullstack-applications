import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, UtensilsCrossed } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import "../styles/recipes.css";

const RECIPE_NAV = [
    { to: "/recipes", label: "Discover", end: true },
    { to: "/recipes/mine", label: "My Recipes" },
    { to: "/recipes/favourites", label: "Favourites" },
    { to: "/recipes/create", label: "Add Recipe" }
];

function MyRecipesPage() {
    const { showToast } = useToast();
    const [recipes, setRecipes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [recipeToDelete, setRecipeToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const loadMine = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get("/recipes/mine");
            setRecipes(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load your recipes", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadMine();
    }, [loadMine]);

    const handleDelete = async () => {
        if (!recipeToDelete) return;
        setDeleting(true);
        try {
            await api.delete(`/recipes/${recipeToDelete._id}`);
            setRecipes(prev => prev.filter(r => r._id !== recipeToDelete._id));
            showToast("Recipe deleted", "success");
            setRecipeToDelete(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete recipe", "error");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <TaskLayout taskNumber="17" title="My Recipes" navItems={RECIPE_NAV}>
            <div className="recipe-workspace recipe-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading your recipes...</span>
                    </div>
                ) : recipes.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <UtensilsCrossed size={22} strokeWidth={1.8} />
                        </div>
                        <h3>You have not published any recipes yet</h3>
                        <Link to="/recipes/create" className="ui-btn ui-btn-primary" style={{ marginTop: "12px" }}>
                            <Plus size={16} />
                            <span>Create Your First Recipe</span>
                        </Link>
                    </div>
                ) : (
                    <div className="recipe-grid">
                        {recipes.map((recipe, idx) => (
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
                                        <Link to={`/recipes/edit/${recipe._id}`} className="ui-btn ui-btn-secondary ui-btn-sm">
                                            <Pencil size={14} />
                                            <span>Edit</span>
                                        </Link>
                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-danger ui-btn-sm"
                                            onClick={() => setRecipeToDelete(recipe)}
                                        >
                                            <Trash2 size={14} />
                                            <span>Delete</span>
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(recipeToDelete)}
                title="Delete Recipe?"
                message={`Delete "${recipeToDelete?.title || ""}" permanently?`}
                confirmLabel="Delete"
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => setRecipeToDelete(null)}
            />
        </TaskLayout>
    );
}

export default MyRecipesPage;
