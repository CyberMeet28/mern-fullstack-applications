import { Pin, PinOff, Pencil, Trash2 } from "lucide-react";

function NoteCard({ note, index, isEditing, onTogglePin, onEdit, onDeleteRequest }) {
    const updatedLabel = new Date(note.updatedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });

    return (
        <article
            className={`ui-card note-card ui-stagger-item${note.pinned ? " is-pinned" : ""}${isEditing ? " is-editing" : ""}`}
            style={{ "--stagger-index": Math.min(index, 12) }}
        >
            <div className="note-card-header">
                <div className="note-card-title-wrap">
                    {note.pinned && (
                        <span className="note-pin-badge">
                            <Pin size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span>Pinned</span>
                        </span>
                    )}
                    <h3 className="note-card-title">{note.title}</h3>
                </div>

                <button
                    type="button"
                    className={`note-pin-btn${note.pinned ? " is-active" : ""}`}
                    onClick={() => onTogglePin(note)}
                    aria-pressed={Boolean(note.pinned)}
                    aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
                    title={note.pinned ? "Unpin note" : "Pin note to top"}
                >
                    {note.pinned ? (
                        <PinOff size={16} strokeWidth={2} aria-hidden="true" />
                    ) : (
                        <Pin size={16} strokeWidth={2} aria-hidden="true" />
                    )}
                </button>
            </div>

            <p className="note-card-content">{note.content}</p>

            <div className="note-card-footer">
                <span className="note-card-date">Updated {updatedLabel}</span>

                <div className="note-card-actions">
                    <button
                        type="button"
                        className="ui-btn ui-btn-secondary ui-btn-sm"
                        onClick={() => onEdit(note)}
                    >
                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Edit</span>
                    </button>

                    <button
                        type="button"
                        className="ui-btn ui-btn-ghost ui-btn-sm note-delete-btn"
                        onClick={() => onDeleteRequest(note)}
                        aria-label={`Delete ${note.title}`}
                    >
                        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Delete</span>
                    </button>
                </div>
            </div>
        </article>
    );
}

export default NoteCard;
