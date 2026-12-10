import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { Send, MessageSquare, Wifi, WifiOff, UserCheck, Edit3, AlertCircle } from "lucide-react";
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

    const [messages, setMessages] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [historyError, setHistoryError] = useState("");

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [connected, setConnected] = useState(false);

    const socketRef = useRef(null);
    const bottomRef = useRef(null);

    // Load previous messages from MongoDB
    useEffect(() => {
        let active = true;
        api.get("/chat/messages")
            .then(res => {
                if (active) setMessages(res.data);
            })
            .catch(err => {
                if (active) {
                    setHistoryError(err.response?.data?.message || "Failed to load chat history");
                }
            })
            .finally(() => {
                if (active) setLoadingHistory(false);
            });

        return () => {
            active = false;
        };
    }, []);

    // Connect Socket.IO cleanly and remove all listeners on unmount
    useEffect(() => {
        if (!token || !chatUsername) return;

        const socket = io(SERVER_URL, {
            auth: { token },
            transports: ["websocket", "polling"]
        });

        socketRef.current = socket;

        const handleConnect = () => setConnected(true);
        const handleDisconnect = () => setConnected(false);
        const handleConnectError = () => setConnected(false);

        const handleIncomingMessage = (incoming) => {
            if (!incoming || !incoming._id) return;
            setMessages(prev => {
                if (prev.some(item => item._id === incoming._id)) {
                    return prev;
                }
                return [...prev, incoming];
            });
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleConnectError);
        socket.on("chat:message", handleIncomingMessage);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("connect_error", handleConnectError);
            socket.off("chat:message", handleIncomingMessage);
            socket.disconnect();
            socketRef.current = null;
            setConnected(false);
        };
    }, [token, chatUsername]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, chatUsername]);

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
        showToast(`Joined chat as ${trimmed}`, "success");
    };

    const handleChangeUsername = () => {
        setUsernameInput(chatUsername);
        sessionStorage.removeItem(SESSION_USERNAME_KEY);
        setChatUsername("");
    };

    const sendCurrentMessage = () => {
        const trimmed = text.trim();
        if (!trimmed || sending) return;

        const socket = socketRef.current;
        if (!socket || !socket.connected) {
            showToast("Socket is still connecting. Please wait a moment.", "error");
            return;
        }

        setSending(true);
        socket.emit(
            "chat:send",
            { username: chatUsername, text: trimmed },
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
            title="Simple Chat App"
            subtitle="Exchange real-time messages across browser tabs via Socket.IO with persistent MongoDB chat history."
        >
            <div className="chat-workspace">
                {!chatUsername ? (
                    <form className="ui-card chat-username-card" onSubmit={handleSetUsername} noValidate>
                        <div className="chat-username-icon" aria-hidden="true">
                            <MessageSquare size={22} strokeWidth={1.85} />
                        </div>
                        <h2>Choose a Chat Username</h2>
                        <p className="chat-username-desc">
                            Enter the display name shown alongside your messages in the live room.
                        </p>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="chat-username-input">
                                Chat Username <span className="ui-required" aria-hidden="true">*</span>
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
                            <span>Enter Chat Room</span>
                        </button>
                    </form>
                ) : (
                    <section className="ui-card chat-room-card" aria-label="Real-time chat room">
                        <div className="chat-room-header">
                            <div className="chat-room-identity">
                                <span className="chat-active-user">
                                    Chatting as <strong>{chatUsername}</strong>
                                </span>
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-ghost ui-btn-sm"
                                    onClick={handleChangeUsername}
                                >
                                    <Edit3 size={14} strokeWidth={2} aria-hidden="true" />
                                    <span>Change Name</span>
                                </button>
                            </div>

                            <span className={`chat-status-pill${connected ? " is-online" : " is-offline"}`}>
                                {connected ? (
                                    <>
                                        <Wifi size={14} strokeWidth={2} aria-hidden="true" />
                                        <span>Live Connected</span>
                                    </>
                                ) : (
                                    <>
                                        <WifiOff size={14} strokeWidth={2} aria-hidden="true" />
                                        <span>Connecting...</span>
                                    </>
                                )}
                            </span>
                        </div>

                        <div className="chat-messages-pane" role="log" aria-live="polite" aria-label="Chat messages">
                            {historyError && (
                                <div className="ui-alert ui-alert-error" role="alert">
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{historyError}</span>
                                </div>
                            )}

                            {loadingHistory ? (
                                <div className="ui-loading-box">
                                    <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                                    <span>Loading previous messages...</span>
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="chat-empty-state">
                                    <MessageSquare size={26} strokeWidth={1.7} aria-hidden="true" />
                                    <p>No messages yet. Say hello to start the conversation.</p>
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
                                placeholder={`Message as ${chatUsername}...`}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                onKeyDown={handleKeyDown}
                                maxLength={1000}
                            />
                            <button
                                type="submit"
                                className="ui-btn ui-btn-primary chat-send-btn"
                                disabled={!text.trim() || !connected || sending}
                            >
                                <Send size={16} strokeWidth={2} aria-hidden="true" />
                                <span>Send</span>
                            </button>
                        </form>
                    </section>
                )}
            </div>
        </TaskLayout>
    );
}

export default ChatPage;
