import { useState, useEffect } from "react";
import { Pin, Plus, Save, X } from "lucide-react";

function NoteForm({ editingNote, saving, onSubmit, onCancelEdit }) {
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [pinned, setPinned] = useState(false);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        if (editingNote) {
            setTitle(editingNote.title || "");
            setContent(editingNote.content || "");
            setPinned(Boolean(editingNote.pinned));
            setErrors({});
        } else {
            setTitle("");
            setContent("");
            setPinned(false);
            setErrors({});
        }
    }, [editingNote]);

    const validate = () => {
        const next = {};
        if (!title.trim()) {
            next.title = "Title is required.";
        }
        if (!content.trim()) {
            next.content = "Note content is required.";
        }
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validate()) return;

        const ok = await onSubmit({
            title: title.trim(),
            content: content.trim(),
            pinned
        });

        if (ok && !editingNote) {
            setTitle("");
            setContent("");
            setPinned(false);
            setErrors({});
        }
    };

    return (
        <form className="ui-card notes-form-card" onSubmit={handleSubmit} noValidate>
            <div className="notes-form-header">
                <h2>{editingNote ? "Edit Note" : "Create a New Note"}</h2>
                {editingNote && (
                    <button
                        type="button"
                        className="ui-btn ui-btn-ghost ui-btn-sm"
                        onClick={onCancelEdit}
                    >
                        <X size={15} strokeWidth={2} aria-hidden="true" />
                        <span>Cancel Edit</span>
                    </button>
                )}
            </div>

            <div className="notes-form-grid">
                <div className="ui-field">
                    <label className="ui-label" htmlFor="note-title">
                        Note Title <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <input
                        id="note-title"
                        type="text"
                        placeholder="e.g. Express Middleware Checklist"
                        className={`ui-input${errors.title ? " is-invalid" : ""}`}
                        value={title}
                        onChange={(e) => {
                            setTitle(e.target.value);
                            if (errors.title) setErrors(prev => ({ ...prev, title: "" }));
                        }}
                        aria-invalid={Boolean(errors.title)}
                        aria-describedby={errors.title ? "note-title-error" : undefined}
                    />
                    {errors.title && (
                        <p id="note-title-error" className="ui-field-error" role="alert">
                            {errors.title}
                        </p>
                    )}
                </div>

                <div className="ui-field">
                    <label className="ui-label" htmlFor="note-content">
                        Content <span className="ui-required" aria-hidden="true">*</span>
                    </label>
                    <textarea
                        id="note-content"
                        placeholder="Write your note details..."
                        className={`ui-textarea${errors.content ? " is-invalid" : ""}`}
                        value={content}
                        onChange={(e) => {
                            setContent(e.target.value);
                            if (errors.content) setErrors(prev => ({ ...prev, content: "" }));
                        }}
                        aria-invalid={Boolean(errors.content)}
                        aria-describedby={errors.content ? "note-content-error" : undefined}
                    />
                    {errors.content && (
                        <p id="note-content-error" className="ui-field-error" role="alert">
                            {errors.content}
                        </p>
                    )}
                </div>
            </div>

            <div className="notes-form-footer">
                <label className="notes-pin-checkbox">
                    <input
                        type="checkbox"
                        checked={pinned}
                        onChange={(e) => setPinned(e.target.checked)}
                    />
                    <Pin size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Pin note to top</span>
                </label>

                <button
                    type="submit"
                    className="ui-btn ui-btn-primary"
                    disabled={saving}
                >
                    {saving ? (
                        <>
                            <span className="ui-spinner" aria-hidden="true" />
                            <span>Saving...</span>
                        </>
                    ) : editingNote ? (
                        <>
                            <Save size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Save Changes</span>
                        </>
                    ) : (
                        <>
                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Add Note</span>
                        </>
                    )}
                </button>
            </div>
        </form>
    );
}

export default NoteForm;
