import { useState } from "react";
import { Search, StickyNote, X, AlertCircle } from "lucide-react";
import TaskLayout from "../components/ui/TaskLayout";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import NoteForm from "../components/notes/NoteForm";
import NoteCard from "../components/notes/NoteCard";
import { useNotes } from "../hooks/useNotes";
import { useToast } from "../context/ToastContext";
import "../styles/notes.css";

function NotesPage() {
    const {
        notes,
        search,
        setSearch,
        loading,
        saving,
        error,
        addNote,
        updateNote,
        togglePin,
        deleteNote
    } = useNotes();

    const { showToast } = useToast();
    const [editingNote, setEditingNote] = useState(null);
    const [noteToDelete, setNoteToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const handleFormSubmit = async (formData) => {
        try {
            if (editingNote) {
                await updateNote(editingNote._id, formData);
                setEditingNote(null);
                showToast("Note updated successfully", "success");
            } else {
                await addNote(formData);
                showToast("Note saved to MongoDB", "success");
            }
            return true;
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save note", "error");
            return false;
        }
    };

    const handleTogglePin = async (note) => {
        try {
            const updated = await togglePin(note);
            showToast(updated.pinned ? "Note pinned to top" : "Note unpinned", "info");
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update pin status", "error");
        }
    };

    const handleConfirmDelete = async () => {
        if (!noteToDelete) return;
        setDeleting(true);
        try {
            await deleteNote(noteToDelete._id);
            if (editingNote?._id === noteToDelete._id) {
                setEditingNote(null);
            }
            showToast("Note deleted", "success");
            setNoteToDelete(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to delete note", "error");
        } finally {
            setDeleting(false);
        }
    };

    const pinnedCount = notes.filter(n => n.pinned).length;

    return (
        <TaskLayout
            taskNumber="06"
            title="Notes App"
            subtitle="Manage personal notes powered by a custom React hook (useNotes). Pin important notes to keep them at the top and search by title."
        >
            <div className="notes-workspace">
                <NoteForm
                    editingNote={editingNote}
                    saving={saving}
                    onSubmit={handleFormSubmit}
                    onCancelEdit={() => setEditingNote(null)}
                />

                <section className="notes-list-section" aria-label="Saved notes">
                    <div className="notes-toolbar">
                        <div className="notes-search-wrap">
                            <Search size={17} className="notes-search-icon" aria-hidden="true" />
                            <input
                                type="search"
                                className="ui-input notes-search-input"
                                placeholder="Search notes by title..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                aria-label="Search notes by title"
                            />
                            {search && (
                                <button
                                    type="button"
                                    className="notes-search-clear"
                                    onClick={() => setSearch("")}
                                    aria-label="Clear search"
                                >
                                    <X size={15} strokeWidth={2} aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        <div className="notes-meta-summary">
                            <span>{notes.length} {notes.length === 1 ? "note" : "notes"}</span>
                            {pinnedCount > 0 && <span>· {pinnedCount} pinned</span>}
                        </div>
                    </div>

                    {error && (
                        <div className="ui-alert ui-alert-error" role="alert">
                            <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    {loading ? (
                        <div className="ui-loading-box">
                            <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                            <span>Loading notes...</span>
                        </div>
                    ) : notes.length === 0 ? (
                        <div className="ui-empty-state">
                            <div className="ui-empty-icon" aria-hidden="true">
                                <StickyNote size={22} strokeWidth={1.8} />
                            </div>
                            <h3>{search.trim() ? "No matching notes" : "No notes yet"}</h3>
                            <p>
                                {search.trim()
                                    ? `No note titles matched "${search.trim()}". Try another keyword or clear search.`
                                    : "Create your first note above to persist it in MongoDB."}
                            </p>
                        </div>
                    ) : (
                        <div className="notes-grid">
                            {notes.map((note, idx) => (
                                <NoteCard
                                    key={note._id}
                                    note={note}
                                    index={idx}
                                    isEditing={editingNote?._id === note._id}
                                    onTogglePin={handleTogglePin}
                                    onEdit={(target) => {
                                        setEditingNote(target);
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                    }}
                                    onDeleteRequest={setNoteToDelete}
                                />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <ConfirmDialog
                open={Boolean(noteToDelete)}
                title="Delete Note?"
                message={`Are you sure you want to delete "${noteToDelete?.title || "this note"}"? This action cannot be undone.`}
                confirmLabel="Delete Note"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setNoteToDelete(null)}
            />
        </TaskLayout>
    );
}

export default NotesPage;
