import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import {
    Send,
    MessageSquare,
    Wifi,
    WifiOff,
    UserCheck,
    Edit3,
    AlertCircle,
    Users,
    Hash,
    Plus,
    X
} from "lucide-react";
import api, { SERVER_URL } from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/chat.css";

const SESSION_USERNAME_KEY = "chat_username";

function ChatPage() {
    const { token, user } = useAuth();
    const { showToast } = useToast();

    const [chatUsername, setChatUsername] = useState(() => {
        return sessionStorage.getItem(SESSION_USERNAME_KEY) || "";
    });
    const [usernameInput, setUsernameInput] = useState(() => {
        return sessionStorage.getItem(SESSION_USERNAME_KEY) || user?.name || "";
    });
    const [usernameError, setUsernameError] = useState("");

    const [groups, setGroups] = useState([]);
    const [activeGroup, setActiveGroup] = useState(null);
    const [loadingGroups, setLoadingGroups] = useState(true);

    const [showNewGroup, setShowNewGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState("");
    const [newGroupDesc, setNewGroupDesc] = useState("");
    const [creatingGroup, setCreatingGroup] = useState(false);

    const [messages, setMessages] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [historyError, setHistoryError] = useState("");

    const [onlineMembers, setOnlineMembers] = useState([]);
    const [typingUsers, setTypingUsers] = useState([]);

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [connected, setConnected] = useState(false);

    const socketRef = useRef(null);
    const activeGroupRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const bottomRef = useRef(null);

    useEffect(() => {
        activeGroupRef.current = activeGroup;
    }, [activeGroup]);

    // Load groups once authenticated and username is set
    useEffect(() => {
        if (!token || !chatUsername) return;
        let active = true;
        setLoadingGroups(true);

        api.get("/chat/groups")
            .then(res => {
                if (!active) return;
                setGroups(res.data);
                if (res.data.length > 0) {
                    setActiveGroup(prev => prev || res.data[0]);
                }
            })
            .catch(err => {
                if (active) {
                    showToast(err.response?.data?.message || "Failed to load chat groups", "error");
                }
            })
            .finally(() => {
                if (active) setLoadingGroups(false);
            });

        return () => {
            active = false;
        };
    }, [token, chatUsername, showToast]);

    // Connect Socket.IO and listen for real-time group events
    useEffect(() => {
        if (!token || !chatUsername) return;

        const socket = io(SERVER_URL, {
            auth: { token },
            transports: ["websocket", "polling"]
        });

        socketRef.current = socket;

        const handleConnect = () => {
            setConnected(true);
            const current = activeGroupRef.current;
            if (current?._id) {
                socket.emit("chat:join", { groupId: current._id, username: chatUsername }, (ack) => {
                    if (ack?.ok && Array.isArray(ack.members)) {
                        setOnlineMembers(ack.members);
                    }
                });
            }
        };

        const handleDisconnect = () => {
            setConnected(false);
        };

        const handleIncomingMessage = (incoming) => {
            if (!incoming || !incoming._id) return;
            const current = activeGroupRef.current;
            if (!current) return;

            const matchesGroup =
                incoming.group === current._id ||
                (!incoming.group && current.name === "General");

            if (!matchesGroup) return;

            setMessages(prev => {
                if (prev.some(item => item._id === incoming._id)) {
                    return prev;
                }
                return [...prev, incoming];
            });
        };

        const handleMembersUpdate = (payload) => {
            const current = activeGroupRef.current;
            if (current && payload?.groupId === current._id) {
                setOnlineMembers(payload.members || []);
            }
        };

        const handleTyping = (payload) => {
            const current = activeGroupRef.current;
            if (!current || payload?.groupId !== current._id) return;
            if (!payload.username || payload.username === chatUsername) return;

            setTypingUsers(prev =>
                prev.includes(payload.username) ? prev : [...prev, payload.username]
            );
        };

        const handleStopTyping = (payload) => {
            const current = activeGroupRef.current;
            if (!current || payload?.groupId !== current._id) return;
            setTypingUsers(prev => prev.filter(name => name !== payload.username));
        };

        const handleGroupCreated = (group) => {
            if (!group || !group._id) return;
            setGroups(prev => {
                if (prev.some(g => g._id === group._id)) return prev;
                return [...prev, group];
            });
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleDisconnect);
        socket.on("chat:message", handleIncomingMessage);
        socket.on("chat:members", handleMembersUpdate);
        socket.on("chat:typing", handleTyping);
        socket.on("chat:stop_typing", handleStopTyping);
        socket.on("chat:group_created", handleGroupCreated);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("connect_error", handleDisconnect);
            socket.off("chat:message", handleIncomingMessage);
            socket.off("chat:members", handleMembersUpdate);
            socket.off("chat:typing", handleTyping);
            socket.off("chat:stop_typing", handleStopTyping);
            socket.off("chat:group_created", handleGroupCreated);
            socket.disconnect();
            socketRef.current = null;
            setConnected(false);
        };
    }, [token, chatUsername]);

    // Join selected group room and load its message history
    useEffect(() => {
        if (!token || !chatUsername || !activeGroup?._id) return;
        let active = true;

        setLoadingHistory(true);
        setHistoryError("");
        setTypingUsers([]);

        api.get("/chat/messages", { params: { groupId: activeGroup._id } })
            .then(res => {
                if (active) setMessages(res.data);
            })
            .catch(err => {
                if (active) {
                    setHistoryError(err.response?.data?.message || "Failed to load group messages");
                }
            })
            .finally(() => {
                if (active) setLoadingHistory(false);
            });

        const socket = socketRef.current;
        if (socket && socket.connected) {
            socket.emit("chat:join", { groupId: activeGroup._id, username: chatUsername }, (ack) => {
                if (active && ack?.ok && Array.isArray(ack.members)) {
                    setOnlineMembers(ack.members);
                }
            });
        }

        return () => {
            active = false;
        };
    }, [token, chatUsername, activeGroup]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, typingUsers, activeGroup]);

    const handleSetUsername = (e) => {
        e.preventDefault();
        const trimmed = usernameInput.trim();
        if (trimmed.length < 2 || trimmed.length > 40) {
            setUsernameError("Username must be between 2 and 40 characters.");
            return;
        }
        setUsernameError("");
        sessionStorage.setItem(SESSION_USERNAME_KEY, trimmed);
        setChatUsername(trimmed);
        showToast(`Joined group chat as ${trimmed}`, "success");
    };

    const handleChangeUsername = () => {
        setUsernameInput(chatUsername);
        sessionStorage.removeItem(SESSION_USERNAME_KEY);
        setChatUsername("");
        setOnlineMembers([]);
        setTypingUsers([]);
    };

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        const trimmedName = newGroupName.trim();
        if (trimmedName.length < 2) {
            showToast("Group name must be at least 2 characters", "error");
            return;
        }

        setCreatingGroup(true);
        try {
            const res = await api.post("/chat/groups", {
                name: trimmedName,
                description: newGroupDesc.trim()
            });

            setGroups(prev => {
                if (prev.some(g => g._id === res.data._id)) return prev;
                return [...prev, res.data];
            });
            setActiveGroup(res.data);
            setNewGroupName("");
            setNewGroupDesc("");
            setShowNewGroup(false);
            showToast(`Group #${res.data.name} created`, "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to create group", "error");
        } finally {
            setCreatingGroup(false);
        }
    };

    const handleInputChange = (val) => {
        setText(val);
        const socket = socketRef.current;
        if (!socket || !socket.connected || !activeGroup?._id) return;

        if (val.trim()) {
            socket.emit("chat:typing", { groupId: activeGroup._id, username: chatUsername });
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => {
                socket.emit("chat:stop_typing", { groupId: activeGroup._id, username: chatUsername });
            }, 1500);
        } else {
            clearTimeout(typingTimeoutRef.current);
            socket.emit("chat:stop_typing", { groupId: activeGroup._id, username: chatUsername });
        }
    };

    const sendCurrentMessage = () => {
        const trimmed = text.trim();
        if (!trimmed || sending || !activeGroup?._id) return;

        const socket = socketRef.current;
        if (!socket || !socket.connected) {
            showToast("Socket is still connecting. Please wait.", "error");
            return;
        }

        clearTimeout(typingTimeoutRef.current);
        socket.emit("chat:stop_typing", { groupId: activeGroup._id, username: chatUsername });

        setSending(true);
        socket.emit(
            "chat:send",
            { username: chatUsername, text: trimmed, groupId: activeGroup._id },
            (ack) => {
                setSending(false);
                if (ack?.error) {
                    showToast(ack.error, "error");
                    return;
                }
                if (ack?.message?._id) {
                    setMessages(prev => {
                        if (prev.some(item => item._id === ack.message._id)) return prev;
                        return [...prev, ack.message];
                    });
                }
                setText("");
            }
        );
    };

    const handleSendSubmit = (e) => {
        e.preventDefault();
        sendCurrentMessage();
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            sendCurrentMessage();
        }
    };

    return (
        <TaskLayout
            taskNumber="10"
            title="Real-Time Group Chat"
            subtitle="Create or join groups, see active members online, and exchange real-time messages via Socket.IO."
        >
            <div className="chat-workspace">
                {!chatUsername ? (
                    <form className="ui-card chat-username-card" onSubmit={handleSetUsername} noValidate>
                        <div className="chat-username-icon" aria-hidden="true">
                            <MessageSquare size={22} strokeWidth={1.85} />
                        </div>
                        <h2>Enter Group Chat</h2>
                        <p className="chat-username-desc">
                            Choose your display name to join rooms and chat live.
                        </p>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="chat-username-input">
                                Display Name <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <input
                                id="chat-username-input"
                                type="text"
                                placeholder="e.g. Meet"
                                className={`ui-input${usernameError ? " is-invalid" : ""}`}
                                value={usernameInput}
                                onChange={(e) => {
                                    setUsernameInput(e.target.value);
                                    setUsernameError("");
                                }}
                                autoFocus
                            />
                            {usernameError && (
                                <p className="ui-field-error" role="alert">{usernameError}</p>
                            )}
                        </div>

                        <button type="submit" className="ui-btn ui-btn-primary chat-join-btn">
                            <UserCheck size={17} strokeWidth={2} aria-hidden="true" />
                            <span>Join Group Chat</span>
                        </button>
                    </form>
                ) : (
                    <div className="ui-card chat-group-shell">
                        {/* Left Sidebar: Groups & Online Members */}
                        <aside className="chat-sidebar" aria-label="Chat groups and online members">
                            <div className="chat-sidebar-section">
                                <div className="chat-sidebar-head">
                                    <h3>Groups</h3>
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-secondary ui-btn-sm"
                                        onClick={() => setShowNewGroup(prev => !prev)}
                                    >
                                        {showNewGroup ? <X size={14} /> : <Plus size={14} />}
                                        <span>{showNewGroup ? "Close" : "New"}</span>
                                    </button>
                                </div>

                                {showNewGroup && (
                                    <form className="chat-new-group-form" onSubmit={handleCreateGroup}>
                                        <input
                                            type="text"
                                            className="ui-input"
                                            placeholder="Group name"
                                            value={newGroupName}
                                            onChange={(e) => setNewGroupName(e.target.value)}
                                            maxLength={40}
                                            required
                                        />
                                        <input
                                            type="text"
                                            className="ui-input"
                                            placeholder="Description (optional)"
                                            value={newGroupDesc}
                                            onChange={(e) => setNewGroupDesc(e.target.value)}
                                            maxLength={140}
                                        />
                                        <button
                                            type="submit"
                                            className="ui-btn ui-btn-primary ui-btn-sm"
                                            disabled={creatingGroup}
                                        >
                                            {creatingGroup ? "Creating..." : "Create Group"}
                                        </button>
                                    </form>
                                )}

                                {loadingGroups ? (
                                    <p className="chat-sidebar-muted">Loading groups...</p>
                                ) : (
                                    <ul className="chat-group-list">
                                        {groups.map(group => {
                                            const isActive = activeGroup?._id === group._id;
                                            return (
                                                <li key={group._id}>
                                                    <button
                                                        type="button"
                                                        className={`chat-group-btn${isActive ? " is-active" : ""}`}
                                                        onClick={() => setActiveGroup(group)}
                                                    >
                                                        <Hash size={15} strokeWidth={2} aria-hidden="true" />
                                                        <span className="chat-group-name">{group.name}</span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>

                            <div className="chat-sidebar-section chat-members-section">
                                <div className="chat-sidebar-head">
                                    <h3>
                                        <Users size={15} strokeWidth={2} aria-hidden="true" />
                                        <span>Online ({onlineMembers.length})</span>
                                    </h3>
                                </div>

                                {onlineMembers.length === 0 ? (
                                    <p className="chat-sidebar-muted">No active users</p>
                                ) : (
                                    <ul className="chat-member-list">
                                        {onlineMembers.map(member => (
                                            <li key={member} className="chat-member-item">
                                                <span className="chat-member-dot" aria-hidden="true" />
                                                <span>
                                                    {member}
                                                    {member === chatUsername ? " (You)" : ""}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </aside>

                        {/* Main Room Area */}
                        <section className="chat-room-main" aria-label="Group chat room">
                            <div className="chat-room-header">
                                <div className="chat-room-title-wrap">
                                    <div className="chat-room-title-row">
                                        <Hash size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <h2>{activeGroup?.name || "Chat"}</h2>
                                    </div>
                                    {activeGroup?.description && (
                                        <p className="chat-room-desc">{activeGroup.description}</p>
                                    )}
                                </div>

                                <div className="chat-room-controls">
                                    <span className="chat-active-user">
                                        <strong>{chatUsername}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-ghost ui-btn-sm"
                                        onClick={handleChangeUsername}
                                    >
                                        <Edit3 size={14} strokeWidth={2} aria-hidden="true" />
                                        <span>Change</span>
                                    </button>
                                    <span className={`chat-status-pill${connected ? " is-online" : " is-offline"}`}>
                                        {connected ? (
                                            <>
                                                <Wifi size={14} strokeWidth={2} aria-hidden="true" />
                                                <span>Live</span>
                                            </>
                                        ) : (
                                            <>
                                                <WifiOff size={14} strokeWidth={2} aria-hidden="true" />
                                                <span>Connecting...</span>
                                            </>
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="chat-messages-pane" role="log" aria-live="polite" aria-label="Group messages">
                                {historyError && (
                                    <div className="ui-alert ui-alert-error" role="alert">
                                        <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                        <span>{historyError}</span>
                                    </div>
                                )}

                                {loadingHistory ? (
                                    <div className="ui-loading-box">
                                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                                        <span>Loading group messages...</span>
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="chat-empty-state">
                                        <MessageSquare size={26} strokeWidth={1.7} aria-hidden="true" />
                                        <p>No messages in #{activeGroup?.name || "group"} yet. Say hello!</p>
                                    </div>
                                ) : (
                                    messages.map(msg => {
                                        const isOutgoing = msg.username === chatUsername;
                                        const timeLabel = new Date(msg.createdAt).toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit"
                                        });

                                        return (
                                            <div
                                                key={msg._id}
                                                className={`chat-bubble-row${isOutgoing ? " is-outgoing" : " is-incoming"}`}
                                            >
                                                <div className="chat-bubble">
                                                    <div className="chat-bubble-meta">
                                                        <span className="chat-bubble-author">{msg.username}</span>
                                                        <span className="chat-bubble-time">{timeLabel}</span>
                                                    </div>
                                                    <p className="chat-bubble-text">{msg.text}</p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}

                                {typingUsers.length > 0 && (
                                    <div className="chat-typing-indicator" aria-live="polite">
                                        <span className="chat-typing-dots" aria-hidden="true">
                                            <span />
                                            <span />
                                            <span />
                                        </span>
                                        <span>
                                            {typingUsers.join(", ")} {typingUsers.length === 1 ? "is" : "are"} typing...
                                        </span>
                                    </div>
                                )}

                                <div ref={bottomRef} />
                            </div>

                            <form className="chat-composer" onSubmit={handleSendSubmit}>
                                <label className="sr-only" htmlFor="chat-message-input">
                                    Message
                                </label>
                                <input
                                    id="chat-message-input"
                                    type="text"
                                    className="ui-input chat-composer-input"
                                    placeholder={activeGroup ? `Message #${activeGroup.name}...` : "Type a message..."}
                                    value={text}
                                    onChange={(e) => handleInputChange(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    maxLength={1000}
                                />
                                <button
                                    type="submit"
                                    className="ui-btn ui-btn-primary chat-send-btn"
                                    disabled={!text.trim() || !connected || sending || !activeGroup}
                                >
                                    <Send size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Send</span>
                                </button>
                            </form>
                        </section>
                    </div>
                )}
            </div>
        </TaskLayout>
    );
}

export default ChatPage;
