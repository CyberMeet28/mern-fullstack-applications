import { useState, useEffect, useRef } from "react";
import { QueryClient, QueryClientProvider, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import {
    Heart,
    MessageCircle,
    Send,
    Bell,
    UserPlus,
    UserMinus,
    Flag,
    ShieldBan,
    Image as ImageIcon,
    Trash2
} from "lucide-react";
import api, { SERVER_URL } from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import "../styles/social.css";

const socialQueryClient = new QueryClient();

function SocialFeedWorkspace() {
    const { token, user } = useAuth();
    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const currentUserId = user?._id || user?.id;

    // Composer state
    const [caption, setCaption] = useState("");
    const [mediaFiles, setMediaFiles] = useState([]);
    const [posting, setPosting] = useState(false);

    // People search & profile modal
    const [userSearch, setUserSearch] = useState("");
    const [people, setPeople] = useState([]);
    const [profileModal, setProfileModal] = useState(null);

    // Notifications
    const [notifications, setNotifications] = useState([]);

    // Comments drawer per post
    const [openComments, setOpenComments] = useState({});
    const [commentsByPost, setCommentsByPost] = useState({});
    const [commentInput, setCommentInput] = useState({});

    const loadMoreRef = useRef(null);

    const {
        data,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading
    } = useInfiniteQuery({
        queryKey: ["social-feed"],
        queryFn: async ({ pageParam = "" }) => {
            const res = await api.get("/social/feed", {
                params: { cursor: pageParam, limit: 8 }
            });
            return res.data;
        },
        getNextPageParam: (lastPage) => lastPage.nextCursor || undefined
    });

    // Deduplicate posts across cursor pages
    const posts = [];
    const seenIds = new Set();
    for (const page of data?.pages || []) {
        for (const p of page.posts || []) {
            if (!seenIds.has(p._id)) {
                seenIds.add(p._id);
                posts.push(p);
            }
        }
    }

    // Infinite scroll IntersectionObserver
    useEffect(() => {
        const el = loadMoreRef.current;
        if (!el || !hasNextPage) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
                fetchNextPage();
            }
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    // Load people & notifications
    useEffect(() => {
        api.get("/social/users", { params: { search: userSearch.trim() } })
            .then(res => setPeople(res.data))
            .catch(() => {});
    }, [userSearch]);

    useEffect(() => {
        api.get("/social/notifications")
            .then(res => setNotifications(res.data))
            .catch(() => {});
    }, []);

    // Real-time Socket.IO notifications
    useEffect(() => {
        if (!token) return;
        const socket = io(SERVER_URL, { auth: { token }, transports: ["websocket", "polling"] });

        const onNotif = (notif) => {
            if (!notif?._id) return;
            setNotifications(prev => (prev.some(n => n._id === notif._id) ? prev : [notif, ...prev]));
            showToast(`${notif.actorId?.name || "Someone"} ${notif.type}ed`, "info");
        };

        socket.on("social:notification", onNotif);
        return () => {
            socket.off("social:notification", onNotif);
            socket.disconnect();
        };
    }, [token, showToast]);

    const handleCreatePost = async (e) => {
        e.preventDefault();
        if (!caption.trim() && mediaFiles.length === 0) return;

        const formData = new FormData();
        formData.append("caption", caption.trim());
        for (const f of mediaFiles) {
            formData.append("media", f);
        }

        setPosting(true);
        try {
            await api.post("/social/posts", formData);
            setCaption("");
            setMediaFiles([]);
            showToast("Post published!", "success");
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to publish post", "error");
        } finally {
            setPosting(false);
        }
    };

    const handleToggleLike = async (post) => {
        try {
            if (post.likedByMe) {
                await api.delete(`/social/posts/${post._id}/like`);
            } else {
                await api.post(`/social/posts/${post._id}/like`);
            }
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update like", "error");
        }
    };

    const handleDeletePost = async (postId) => {
        try {
            await api.delete(`/social/posts/${postId}`);
            showToast("Post deleted", "info");
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete post", "error");
        }
    };

    const handleToggleComments = async (postId) => {
        const nextOpen = !openComments[postId];
        setOpenComments(prev => ({ ...prev, [postId]: nextOpen }));
        if (nextOpen && !commentsByPost[postId]) {
            try {
                const res = await api.get(`/social/posts/${postId}/comments`);
                setCommentsByPost(prev => ({ ...prev, [postId]: res.data }));
            } catch {
                // ignore
            }
        }
    };

    const handleAddComment = async (e, postId) => {
        e.preventDefault();
        const text = (commentInput[postId] || "").trim();
        if (!text) return;
        try {
            const res = await api.post(`/social/posts/${postId}/comments`, { text });
            setCommentsByPost(prev => ({
                ...prev,
                [postId]: [...(prev[postId] || []), res.data]
            }));
            setCommentInput(prev => ({ ...prev, [postId]: "" }));
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to comment", "error");
        }
    };

    const handleFollowToggle = async (person) => {
        try {
            if (person.isFollowing) {
                await api.delete(`/social/users/${person._id}/follow`);
                showToast(`Unfollowed ${person.name}`, "info");
            } else {
                await api.post(`/social/users/${person._id}/follow`);
                showToast(`Following ${person.name}`, "success");
            }
            setPeople(prev =>
                prev.map(p => (p._id === person._id ? { ...p, isFollowing: !p.isFollowing } : p))
            );
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Follow action failed", "error");
        }
    };

    const handleBlockUser = async (userId, name) => {
        try {
            await api.post(`/social/users/${userId}/block`);
            setPeople(prev => prev.filter(p => p._id !== userId));
            setProfileModal(null);
            showToast(`Blocked ${name || "user"}`, "info");
            queryClient.invalidateQueries({ queryKey: ["social-feed"] });
        } catch (err) {
            showToast(err.response?.data?.message || "Block failed", "error");
        }
    };

    const handleReportPost = async (postId) => {
        const reason = window.prompt("Reason for reporting this post:");
        if (!reason || !reason.trim()) return;
        try {
            await api.post(`/social/posts/${postId}/report`, { reason: reason.trim() });
            showToast("Post reported", "info");
        } catch (err) {
            showToast(err.response?.data?.message || "Report failed", "error");
        }
    };

    const openProfile = async (userId) => {
        try {
            const res = await api.get(`/social/users/${userId}/profile`);
            setProfileModal(res.data);
        } catch (err) {
            showToast(err.response?.data?.message || "Cannot view profile", "error");
        }
    };

    const markNotificationsRead = async () => {
        try {
            await api.patch("/social/notifications/read");
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        } catch {
            // ignore
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

    return (
        <div className="soc-layout soc-shell">
            <div>
                <form className="soc-card" onSubmit={handleCreatePost} style={{ display: "grid", gap: "10px" }}>
                    <h2 style={{ margin: 0, fontSize: "17px" }}>Create Post</h2>
                    <textarea
                        className="ui-textarea"
                        placeholder="Share an update with your followers..."
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                        <label className="ui-btn ui-btn-secondary ui-btn-sm">
                            <ImageIcon size={15} />
                            <span>{mediaFiles.length > 0 ? `${mediaFiles.length} file(s)` : "Add Photos"}</span>
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                style={{ display: "none" }}
                                onChange={(e) => setMediaFiles(Array.from(e.target.files || []))}
                            />
                        </label>
                        <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm" disabled={posting}>
                            <Send size={14} />
                            <span>{posting ? "Posting..." : "Post"}</span>
                        </button>
                    </div>
                </form>

                {isLoading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" />
                        <span>Loading feed...</span>
                    </div>
                ) : posts.length === 0 ? (
                    <div className="ui-empty-state">
                        <h3>Your feed is empty</h3>
                        <p>Follow people on the right or publish your first post above.</p>
                    </div>
                ) : (
                    <>
                        {posts.map(post => {
                            const isOwner = (post.authorId?._id || post.authorId) === currentUserId;
                            return (
                                <article key={post._id} className="soc-card">
                                    <div className="soc-post-head">
                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-ghost ui-btn-sm"
                                            style={{ paddingLeft: 0 }}
                                            onClick={() => openProfile(post.authorId?._id)}
                                        >
                                            <strong>{post.authorId?.name || "User"}</strong>
                                        </button>
                                        <span style={{ fontSize: "12px", color: "var(--sc-muted)" }}>
                                            {new Date(post.createdAt).toLocaleString()}
                                        </span>
                                    </div>

                                    {post.caption && <p style={{ margin: "0 0 10px", lineHeight: 1.5 }}>{post.caption}</p>}

                                    {post.media?.length > 0 && (
                                        <div className="soc-media-grid">
                                            {post.media.map((src, i) => (
                                                <img key={i} src={src} alt="Post media" />
                                            ))}
                                        </div>
                                    )}

                                    <div className="soc-actions-bar">
                                        <button
                                            type="button"
                                            className={`soc-like-btn${post.likedByMe ? " is-liked" : ""}`}
                                            onClick={() => handleToggleLike(post)}
                                        >
                                            <Heart size={14} fill={post.likedByMe ? "currentColor" : "none"} />
                                            <span>{post.likeCount || 0}</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="ui-btn ui-btn-ghost ui-btn-sm"
                                            onClick={() => handleToggleComments(post._id)}
                                        >
                                            <MessageCircle size={14} />
                                            <span>Comments ({post.commentCount || 0})</span>
                                        </button>

                                        {isOwner ? (
                                            <button
                                                type="button"
                                                className="ui-btn ui-btn-ghost ui-btn-sm"
                                                onClick={() => handleDeletePost(post._id)}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-ghost ui-btn-sm"
                                                    onClick={() => handleReportPost(post._id)}
                                                >
                                                    <Flag size={14} /> Report
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn-ghost ui-btn-sm"
                                                    onClick={() => handleBlockUser(post.authorId?._id, post.authorId?.name)}
                                                >
                                                    <ShieldBan size={14} /> Block
                                                </button>
                                            </>
                                        )}
                                    </div>

                                    {openComments[post._id] && (
                                        <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px solid var(--sc-border)" }}>
                                            {(commentsByPost[post._id] || []).map(c => (
                                                <div key={c._id} style={{ fontSize: "13.5px", marginBottom: "6px" }}>
                                                    <strong>{c.userId?.name}: </strong>
                                                    <span>{c.text}</span>
                                                </div>
                                            ))}
                                            <form onSubmit={(e) => handleAddComment(e, post._id)} style={{ display: "flex", gap: "6px", marginTop: "8px" }}>
                                                <input
                                                    type="text"
                                                    className="ui-input"
                                                    style={{ minHeight: "34px", padding: "5px 10px" }}
                                                    placeholder="Write a comment..."
                                                    value={commentInput[post._id] || ""}
                                                    onChange={(e) => setCommentInput(p => ({ ...p, [post._id]: e.target.value }))}
                                                />
                                                <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">
                                                    Reply
                                                </button>
                                            </form>
                                        </div>
                                    )}
                                </article>
                            );
                        })}

                        <div ref={loadMoreRef} style={{ textAlign: "center", padding: "10px" }}>
                            {isFetchingNextPage && <span>Loading more posts...</span>}
                            {!isFetchingNextPage && hasNextPage && (
                                <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => fetchNextPage()}>
                                    Load More
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>

            <div>
                <div className="soc-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                        <h3 style={{ margin: 0, fontSize: "16px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            <Bell size={16} /> Notifications ({unreadCount})
                        </h3>
                        {unreadCount > 0 && (
                            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={markNotificationsRead}>
                                Mark read
                            </button>
                        )}
                    </div>
                    {notifications.length === 0 ? (
                        <p style={{ color: "var(--sc-muted)", fontSize: "13px", margin: 0 }}>No notifications yet.</p>
                    ) : (
                        notifications.slice(0, 8).map(n => (
                            <div key={n._id} className={`soc-notif-item${n.read ? "" : " is-unread"}`}>
                                <strong>{n.actorId?.name || "Someone"}</strong>{" "}
                                {n.type === "follow" ? "started following you" : n.type === "like" ? "liked your post" : "commented on your post"}
                            </div>
                        ))
                    )}
                </div>

                <div className="soc-card">
                    <h3 style={{ margin: "0 0 10px", fontSize: "16px" }}>Discover People</h3>
                    <input
                        type="text"
                        className="ui-input"
                        placeholder="Search users by name..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        style={{ marginBottom: "12px" }}
                    />
                    {people.length === 0 ? (
                        <p style={{ color: "var(--sc-muted)", fontSize: "13px", margin: 0 }}>No users found.</p>
                    ) : (
                        people.map(person => (
                            <div key={person._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--sc-border)" }}>
                                <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" style={{ paddingLeft: 0 }} onClick={() => openProfile(person._id)}>
                                    <strong>{person.name}</strong>
                                </button>
                                <button
                                    type="button"
                                    className={`ui-btn ${person.isFollowing ? "ui-btn-secondary" : "ui-btn-primary"} ui-btn-sm`}
                                    onClick={() => handleFollowToggle(person)}
                                >
                                    {person.isFollowing ? <UserMinus size={14} /> : <UserPlus size={14} />}
                                    <span>{person.isFollowing ? "Unfollow" : "Follow"}</span>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {profileModal && (
                <div className="ui-modal-backdrop" onClick={() => setProfileModal(null)}>
                    <div className="ui-modal" onClick={(e) => e.stopPropagation()} style={{ display: "grid", gap: "10px" }}>
                        <h2 style={{ margin: 0 }}>{profileModal.user.name}</h2>
                        {profileModal.user.bio && <p style={{ margin: 0 }}>{profileModal.user.bio}</p>}
                        <div style={{ display: "flex", gap: "16px", fontSize: "14px" }}>
                            <span><strong>{profileModal.followersCount}</strong> Followers</span>
                            <span><strong>{profileModal.followingCount}</strong> Following</span>
                            <span><strong>{profileModal.posts.length}</strong> Posts</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                            {profileModal.user._id !== currentUserId && (
                                <button
                                    type="button"
                                    className="ui-btn ui-btn-danger ui-btn-sm"
                                    onClick={() => handleBlockUser(profileModal.user._id, profileModal.user.name)}
                                >
                                    Block User
                                </button>
                            )}
                            <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => setProfileModal(null)}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function SocialPage() {
    return (
        <TaskLayout
            taskNumber="24"
            title="Social Media App"
            subtitle="Follow users, share posts with media, like, comment, and receive real-time notifications."
        >
            <QueryClientProvider client={socialQueryClient}>
                <SocialFeedWorkspace />
            </QueryClientProvider>
        </TaskLayout>
    );
}

export default SocialPage;
