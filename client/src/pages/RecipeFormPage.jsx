import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Plus, Trash2, Upload, Save, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/recipes.css";

const CATEGORIES = ["Breakfast", "Main Course", "Dessert", "Snacks", "Beverages"];

const RECIPE_NAV = [
    { to: "/recipes", label: "Discover", end: true },
    { to: "/recipes/mine", label: "My Recipes" },
    { to: "/recipes/favourites", label: "Favourites" },
    { to: "/recipes/create", label: "Add Recipe" }
];

function RecipeFormPage() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState("Main Course");
    const [preparationTime, setPreparationTime] = useState(15);
    const [cookingTime, setCookingTime] = useState(20);
    const [servings, setServings] = useState(2);

    const [ingredients, setIngredients] = useState([""]);
    const [steps, setSteps] = useState([""]);

    const [imageFile, setImageFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isEdit) return;
        let active = true;
        api.get(`/recipes/${id}`)
            .then(res => {
                if (!active) return;
                const r = res.data;
                setTitle(r.title || "");
                setDescription(r.description || "");
                setCategory(r.category || "Main Course");
                setPreparationTime(r.preparationTime || 15);
                setCookingTime(r.cookingTime || 20);
                setServings(r.servings || 2);
                setIngredients(r.ingredients?.length ? r.ingredients : [""]);
                setSteps(r.steps?.length ? r.steps : [""]);
                setPreviewUrl(r.image || "");
            })
            .catch(err => {
                if (active) setError(err.response?.data?.message || "Failed to load recipe");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id, isEdit]);

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(file.type)) {
            setError("Only JPG, JPEG, PNG and WEBP images are allowed.");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError("Image size must be 5 MB or less.");
            return;
        }

        setError("");
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handleListChange = (setter, idx, value) => {
        setter(prev => prev.map((item, i) => (i === idx ? value : item)));
    };

    const addListItem = (setter) => {
        setter(prev => [...prev, ""]);
    };

    const removeListItem = (setter, idx) => {
        setter(prev => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const cleanIngredients = ingredients.map(i => i.trim()).filter(Boolean);
        const cleanSteps = steps.map(s => s.trim()).filter(Boolean);

        if (title.trim().length < 2) {
            setError("Recipe title must be at least 2 characters.");
            return;
        }
        if (cleanIngredients.length === 0) {
            setError("Add at least one ingredient.");
            return;
        }
        if (cleanSteps.length === 0) {
            setError("Add at least one cooking instruction.");
            return;
        }

        const formData = new FormData();
        formData.append("title", title.trim());
        formData.append("description", description.trim());
        formData.append("category", category);
        formData.append("preparationTime", String(Number(preparationTime) || 1));
        formData.append("cookingTime", String(Number(cookingTime) || 1));
        formData.append("servings", String(Number(servings) || 1));
        formData.append("ingredients", JSON.stringify(cleanIngredients));
        formData.append("steps", JSON.stringify(cleanSteps));
        if (imageFile) {
            formData.append("image", imageFile);
        }

        setSaving(true);
        try {
            if (isEdit) {
                await api.put(`/recipes/${id}`, formData);
                showToast("Recipe updated!", "success");
                navigate(`/recipes/${id}`);
            } else {
                const res = await api.post("/recipes", formData);
                showToast("Recipe published!", "success");
                navigate(`/recipes/${res.data._id}`);
            }
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to save recipe";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    return (
        <TaskLayout
            taskNumber="17"
            title={isEdit ? "Edit Recipe" : "Create Recipe"}
            navItems={RECIPE_NAV}
        >
            <div className="recipe-workspace recipe-shell">
                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading recipe...</span>
                    </div>
                ) : (
                    <form className="recipe-form-card" onSubmit={handleSubmit}>
                        <h2>{isEdit ? "Update Recipe Details" : "Publish a New Recipe"}</h2>

                        {error && (
                            <div className="ui-alert ui-alert-error" role="alert">
                                <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="recipe-title">Recipe Title *</label>
                            <input
                                id="recipe-title"
                                type="text"
                                className="ui-input"
                                placeholder="e.g. Masala Khichdi"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                            />
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="recipe-desc">Description</label>
                            <textarea
                                id="recipe-desc"
                                className="ui-textarea"
                                placeholder="Short summary of the dish..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                        </div>

                        <div className="recipe-form-grid">
                            <div className="ui-field">
                                <label className="ui-label" htmlFor="recipe-cat">Category</label>
                                <select
                                    id="recipe-cat"
                                    className="ui-select"
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                >
                                    {CATEGORIES.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="recipe-prep">Prep Time (min) *</label>
                                <input
                                    id="recipe-prep"
                                    type="number"
                                    min="1"
                                    className="ui-input"
                                    value={preparationTime}
                                    onChange={(e) => setPreparationTime(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="recipe-cook">Cook Time (min) *</label>
                                <input
                                    id="recipe-cook"
                                    type="number"
                                    min="1"
                                    className="ui-input"
                                    value={cookingTime}
                                    onChange={(e) => setCookingTime(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label className="ui-label" htmlFor="recipe-servings">Servings *</label>
                                <input
                                    id="recipe-servings"
                                    type="number"
                                    min="1"
                                    className="ui-input"
                                    value={servings}
                                    onChange={(e) => setServings(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="ui-field">
                            <label className="ui-label">Ingredients *</label>
                            <div className="recipe-dynamic-list">
                                {ingredients.map((item, idx) => (
                                    <div key={idx} className="recipe-dynamic-row">
                                        <input
                                            type="text"
                                            className="ui-input"
                                            placeholder={`Ingredient ${idx + 1}`}
                                            value={item}
                                            onChange={(e) => handleListChange(setIngredients, idx, e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-ghost ui-btn-sm"
                                            onClick={() => removeListItem(setIngredients, idx)}
                                            aria-label="Remove ingredient"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button
                                type="button"
                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                style={{ width: "fit-content", marginTop: "6px" }}
                                onClick={() => addListItem(setIngredients)}
                            >
                                <Plus size={15} />
                                <span>Add Ingredient</span>
                            </button>
                        </div>

                        <div className="ui-field">
                            <label className="ui-label">Cooking Instructions *</label>
                            <div className="recipe-dynamic-list">
                                {steps.map((step, idx) => (
                                    <div key={idx} className="recipe-dynamic-row">
                                        <input
                                            type="text"
                                            className="ui-input"
                                            placeholder={`Step ${idx + 1}`}
                                            value={step}
                                            onChange={(e) => handleListChange(setSteps, idx, e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-ghost ui-btn-sm"
                                            onClick={() => removeListItem(setSteps, idx)}
                                            aria-label="Remove step"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button
                                type="button"
                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                style={{ width: "fit-content", marginTop: "6px" }}
                                onClick={() => addListItem(setSteps)}
                            >
                                <Plus size={15} />
                                <span>Add Step</span>
                            </button>
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="recipe-image">
                                Recipe Image (JPG, PNG, WEBP up to 5 MB)
                            </label>
                            <label className="ui-btn ui-btn-secondary ui-btn-sm" style={{ width: "fit-content" }}>
                                <Upload size={15} />
                                <span>{imageFile ? imageFile.name : "Choose Image"}</span>
                                <input
                                    id="recipe-image"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    style={{ display: "none" }}
                                    onChange={handleImageChange}
                                />
                            </label>

                            {previewUrl && (
                                <div className="recipe-preview-box">
                                    <img src={previewUrl} alt="Recipe preview" />
                                </div>
                            )}
                        </div>

                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                                <Save size={16} />
                                <span>{saving ? "Saving..." : isEdit ? "Update Recipe" : "Publish Recipe"}</span>
                            </button>
                            <Link to={isEdit ? `/recipes/${id}` : "/recipes"} className="ui-btn ui-btn-secondary">
                                Cancel
                            </Link>
                        </div>
                    </form>
                )}
            </div>
        </TaskLayout>
    );
}

export default RecipeFormPage;
