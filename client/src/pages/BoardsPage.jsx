import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
    DndContext,
    PointerSensor,
    useSensor,
    useSensors,
    useDroppable,
    closestCorners
} from "@dnd-kit/core";
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { io } from "socket.io-client";
import {
    Kanban,
    Plus,
    UserPlus,
    History,
    Calendar,
    User as UserIcon,
    Trash2,
    ArrowLeft
} from "lucide-react";
import api, { SERVER_URL } from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/boards.css";

function SortableCard({ card, onOpenEdit }) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id: card._id, data: { type: "card", card } });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className={`kb-task-card${isDragging ? " is-dragging" : ""}`}
            onClick={() => onOpenEdit(card)}
        >
            <strong style={{ fontSize: "14px", color: "var(--kb-ink)" }}>{card.title}</strong>
            {(card.assignee || card.dueDate) && (
                <div className="kb-card-meta">
                    {card.assignee ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <UserIcon size={12} />
                            {card.assignee.name}
                        </span>
                    ) : <span />}
                    {card.dueDate && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Calendar size={12} />
                            {new Date(card.dueDate).toLocaleDateString()}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

function KanbanColumn({ list, cards, onAddCard, onOpenEdit }) {
    const { setNodeRef } = useDroppable({ id: `list:${list._id}`, data: { type: "list", listId: list._id } });
    const [newCardTitle, setNewCardTitle] = useState("");
    const [adding, setAdding] = useState(false);

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!newCardTitle.trim() || adding) return;
        setAdding(true);
        await onAddCard(list._id, newCardTitle.trim());
        setNewCardTitle("");
        setAdding(false);
    };

    return (
        <div className="kb-column">
            <div className="kb-column-head">
                <span>{list.title}</span>
                <span style={{ fontSize: "12px", color: "var(--kb-muted)" }}>{cards.length}</span>
            </div>

            <div ref={setNodeRef} className="kb-card-stack">
                <SortableContext items={cards.map(c => c._id)} strategy={verticalListSortingStrategy}>
                    {cards.map(card => (
                        <SortableCard key={card._id} card={card} onOpenEdit={onOpenEdit} />
                    ))}
                </SortableContext>
            </div>

            <form onSubmit={handleAdd} style={{ display: "flex", gap: "6px" }}>
                <input
                    type="text"
                    className="ui-input"
                    style={{ minHeight: "34px", padding: "5px 9px", fontSize: "13px" }}
                    placeholder="Add a card..."
                    value={newCardTitle}
                    onChange={(e) => setNewCardTitle(e.target.value)}
                />
                <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm" disabled={adding}>
                    <Plus size={14} />
                </button>
            </form>
        </div>
    );
}

function BoardsPage() {
    const { id: boardId } = useParams();
    const navigate = useNavigate();
    const { token } = useAuth();
    const { showToast } = useToast();

    // Board list view state
    const [boards, setBoards] = useState([]);
    const [newBoardTitle, setNewBoardTitle] = useState("");
    const [loadingBoards, setLoadingBoards] = useState(true);

    // Single board workspace state
    const [board, setBoard] = useState(null);
    const [lists, setLists] = useState([]);
    const [cards, setCards] = useState([]);
    const [activities, setActivities] = useState([]);
    const [loadingBoard, setLoadingBoard] = useState(false);

    const [newListTitle, setNewListTitle] = useState("");
    const [inviteEmail, setInviteEmail] = useState("");
    const [showActivity, setShowActivity] = useState(false);

    // Card edit modal
    const [editingCard, setEditingCard] = useState(null);
    const [cardForm, setCardForm] = useState({ title: "", description: "", assignee: "", dueDate: "" });

    const socketRef = useRef(null);
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

    const loadBoards = useCallback(async () => {
        setLoadingBoards(true);
        try {
            const res = await api.get("/boards");
            setBoards(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to load boards", "error");
        } finally {
            setLoadingBoards(false);
        }
    }, [showToast]);

    const loadBoardDetail = useCallback(async () => {
        if (!boardId) return;
        setLoadingBoard(true);
        try {
            const res = await api.get(`/boards/${boardId}`);
            setBoard(res.data.board);
            setLists(res.data.lists || []);
            setCards(res.data.cards || []);
            setActivities(res.data.activities || []);
        } catch (err) {
            showToast(err.response?.data?.message || "Unable to open board", "error");
            navigate("/boards");
        } finally {
            setLoadingBoard(false);
        }
    }, [boardId, navigate, showToast]);

    useEffect(() => {
        if (!boardId) loadBoards();
        else loadBoardDetail();
    }, [boardId, loadBoards, loadBoardDetail]);

    // Real-time Socket.IO board room sync
    useEffect(() => {
        if (!boardId || !token) return;

        const socket = io(SERVER_URL, { auth: { token }, transports: ["websocket", "polling"] });
        socketRef.current = socket;

        const joinRoom = () => {
            socket.emit("board:join", { boardId });
        };

        const handleBoardUpdated = (payload) => {
            if (payload?.boardId === boardId) {
                loadBoardDetail();
            }
        };

        socket.on("connect", joinRoom);
        socket.on("board:updated", handleBoardUpdated);

        return () => {
            socket.off("connect", joinRoom);
            socket.off("board:updated", handleBoardUpdated);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [boardId, token, loadBoardDetail]);

    const handleCreateBoard = async (e) => {
        e.preventDefault();
        if (newBoardTitle.trim().length < 2) return;
        try {
            const res = await api.post("/boards", { title: newBoardTitle.trim() });
            setNewBoardTitle("");
            showToast("Board created", "success");
            navigate(`/boards/${res.data._id}`);
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to create board", "error");
        }
    };

    const handleAddList = async (e) => {
        e.preventDefault();
        if (!newListTitle.trim()) return;
        try {
            await api.post(`/boards/${boardId}/lists`, { title: newListTitle.trim() });
            setNewListTitle("");
            await loadBoardDetail();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add list", "error");
        }
    };

    const handleInvite = async (e) => {
        e.preventDefault();
        if (!inviteEmail.trim()) return;
        try {
            await api.post(`/boards/${boardId}/invite`, { email: inviteEmail.trim() });
            setInviteEmail("");
            showToast("Member invited to board", "success");
            await loadBoardDetail();
        } catch (err) {
            showToast(err.response?.data?.message || "Invite failed", "error");
        }
    };

    const handleAddCard = async (listId, title) => {
        try {
            await api.post("/cards", { boardId, listId, title });
            await loadBoardDetail();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add card", "error");
        }
    };

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const draggedCard = cards.find(c => c._id === active.id);
        if (!draggedCard) return;

        let targetListId = draggedCard.listId;
        let targetCards = [];

        if (String(over.id).startsWith("list:")) {
            targetListId = String(over.id).replace("list:", "");
            targetCards = cards.filter(c => c.listId === targetListId && c._id !== draggedCard._id);
        } else {
            const overCard = cards.find(c => c._id === over.id);
            if (!overCard) return;
            targetListId = overCard.listId;
            targetCards = cards.filter(c => c.listId === targetListId && c._id !== draggedCard._id);
        }

        targetCards.sort((a, b) => a.position - b.position);

        let newPosition = 1000;
        if (String(over.id).startsWith("list:")) {
            const last = targetCards[targetCards.length - 1];
            newPosition = last ? last.position + 1000 : 1000;
        } else {
            const overIndex = targetCards.findIndex(c => c._id === over.id);
            if (overIndex === -1) {
                const last = targetCards[targetCards.length - 1];
                newPosition = last ? last.position + 1000 : 1000;
            } else {
                const prev = targetCards[overIndex - 1];
                const next = targetCards[overIndex];
                if (!prev) newPosition = next.position / 2;
                else newPosition = (prev.position + next.position) / 2;
            }
        }

        // Optimistic update with rollback snapshot
        const previousCards = cards;
        setCards(prev =>
            prev
                .map(c => (c._id === draggedCard._id ? { ...c, listId: targetListId, position: newPosition } : c))
                .sort((a, b) => a.position - b.position)
        );

        try {
            await api.patch(`/cards/${draggedCard._id}/move`, {
                listId: targetListId,
                position: newPosition
            });
        } catch (err) {
            setCards(previousCards);
            showToast(err.response?.data?.message || "Failed to move card; restored position", "error");
        }
    };

    const openEditModal = (card) => {
        setEditingCard(card);
        setCardForm({
            title: card.title || "",
            description: card.description || "",
            assignee: card.assignee?._id || "",
            dueDate: card.dueDate ? new Date(card.dueDate).toISOString().split("T")[0] : ""
        });
    };

    const handleSaveCardEdit = async (e) => {
        e.preventDefault();
        if (!editingCard) return;
        try {
            await api.patch(`/cards/${editingCard._id}`, {
                title: cardForm.title,
                description: cardForm.description,
                assignee: cardForm.assignee || null,
                dueDate: cardForm.dueDate || null
            });
            setEditingCard(null);
            showToast("Card updated", "success");
            await loadBoardDetail();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update card", "error");
        }
    };

    const handleDeleteCard = async () => {
        if (!editingCard) return;
        try {
            await api.delete(`/cards/${editingCard._id}`);
            setEditingCard(null);
            showToast("Card deleted", "info");
            await loadBoardDetail();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete card", "error");
        }
    };

    return (
        <TaskLayout
            taskNumber="22"
            title="Project Management Tool"
            subtitle="Collaborative Kanban boards with drag-and-drop cards, team invites, and real-time updates."
        >
            <div className="kb-workspace kb-shell">
                {!boardId ? (
                    <>
                        <form className="kb-header-bar" onSubmit={handleCreateBoard}>
                            <input
                                type="text"
                                className="ui-input"
                                style={{ flex: 1, minWidth: "220px" }}
                                placeholder="New project board title..."
                                value={newBoardTitle}
                                onChange={(e) => setNewBoardTitle(e.target.value)}
                                required
                            />
                            <button type="submit" className="ui-btn ui-btn-primary">
                                <Plus size={16} />
                                <span>Create Board</span>
                            </button>
                        </form>

                        {loadingBoards ? (
                            <div className="ui-loading-box">
                                <span className="ui-spinner ui-spinner-dark" />
                                <span>Loading boards...</span>
                            </div>
                        ) : boards.length === 0 ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon"><Kanban size={22} /></div>
                                <h3>No project boards yet</h3>
                                <p>Create your first Kanban board above to start organizing tasks.</p>
                            </div>
                        ) : (
                            <div className="kb-board-grid">
                                {boards.map(b => (
                                    <div key={b._id} className="kb-board-tile" onClick={() => navigate(`/boards/${b._id}`)}>
                                        <strong style={{ fontSize: "17px", color: "var(--kb-ink)" }}>{b.title}</strong>
                                        <span style={{ fontSize: "13px", color: "var(--kb-muted)" }}>
                                            Owner: {b.ownerId?.name} · Members: {b.members?.length || 1}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                ) : loadingBoard || !board ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading Kanban workspace...</span>
                    </div>
                ) : (
                    <>
                        <div className="kb-header-bar">
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                <Link to="/boards" className="ui-btn ui-btn-secondary ui-btn-sm">
                                    <ArrowLeft size={14} />
                                    <span>All Boards</span>
                                </Link>
                                <h2 style={{ margin: 0 }}>{board.title}</h2>
                                <span style={{ fontSize: "13px", color: "var(--kb-muted)" }}>
                                    ({board.members?.length || 1} members)
                                </span>
                            </div>

                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                <form onSubmit={handleInvite} style={{ display: "flex", gap: "6px" }}>
                                    <input
                                        type="email"
                                        className="ui-input"
                                        style={{ minHeight: "36px", padding: "6px 10px", width: "210px" }}
                                        placeholder="Invite member by email..."
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        required
                                    />
                                    <button type="submit" className="ui-btn ui-btn-secondary ui-btn-sm">
                                        <UserPlus size={14} />
                                        <span>Invite</span>
                                    </button>
                                </form>

                                <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                    onClick={() => setShowActivity(prev => !prev)}
                                >
                                    <History size={14} />
                                    <span>Activity ({activities.length})</span>
                                </button>
                            </div>
                        </div>

                        {showActivity && (
                            <div className="kb-activity-panel">
                                <h3 style={{ margin: "0 0 10px", fontSize: "15px" }}>Activity History</h3>
                                {activities.length === 0 ? (
                                    <p style={{ color: "var(--kb-muted)", margin: 0 }}>No activity yet.</p>
                                ) : (
                                    <div style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
                                        {activities.map(act => (
                                            <div key={act._id} style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                                                <span>
                                                    <strong>{act.userId?.name || "Member"}</strong>: {act.action}
                                                </span>
                                                <span style={{ color: "var(--kb-muted)", whiteSpace: "nowrap" }}>
                                                    {new Date(act.time).toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
                            <div className="kb-columns-scroll">
                                {lists.map(list => (
                                    <KanbanColumn
                                        key={list._id}
                                        list={list}
                                        cards={cards.filter(c => c.listId === list._id).sort((a, b) => a.position - b.position)}
                                        onAddCard={handleAddCard}
                                        onOpenEdit={openEditModal}
                                    />
                                ))}

                                <form className="kb-column" onSubmit={handleAddList}>
                                    <input
                                        type="text"
                                        className="ui-input"
                                        placeholder="New list title..."
                                        value={newListTitle}
                                        onChange={(e) => setNewListTitle(e.target.value)}
                                        required
                                    />
                                    <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">
                                        <Plus size={14} />
                                        <span>Add List</span>
                                    </button>
                                </form>
                            </div>
                        </DndContext>
                    </>
                )}
            </div>

            {editingCard && (
                <div className="ui-modal-backdrop">
                    <form className="ui-modal" onSubmit={handleSaveCardEdit} style={{ display: "grid", gap: "12px" }}>
                        <h2 style={{ margin: 0 }}>Edit Card</h2>
                        <input
                            type="text"
                            className="ui-input"
                            value={cardForm.title}
                            onChange={(e) => setCardForm(p => ({ ...p, title: e.target.value }))}
                            required
                        />
                        <textarea
                            className="ui-textarea"
                            placeholder="Description..."
                            value={cardForm.description}
                            onChange={(e) => setCardForm(p => ({ ...p, description: e.target.value }))}
                        />
                        <select
                            className="ui-select"
                            value={cardForm.assignee}
                            onChange={(e) => setCardForm(p => ({ ...p, assignee: e.target.value }))}
                        >
                            <option value="">Unassigned</option>
                            {(board?.members || []).map(m => (
                                <option key={m.userId?._id || m.userId} value={m.userId?._id || m.userId}>
                                    {m.userId?.name || "Member"}
                                </option>
                            ))}
                        </select>
                        <input
                            type="date"
                            className="ui-input"
                            value={cardForm.dueDate}
                            onChange={(e) => setCardForm(p => ({ ...p, dueDate: e.target.value }))}
                        />
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                            <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={handleDeleteCard}>
                                <Trash2 size={14} />
                                <span>Delete</span>
                            </button>
                            <div style={{ display: "flex", gap: "8px" }}>
                                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setEditingCard(null)}>
                                    Cancel
                                </button>
                                <button type="submit" className="ui-btn ui-btn-primary">
                                    Save
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </TaskLayout>
    );
}

export default BoardsPage;
