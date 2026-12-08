import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { SERVER_URL } from "../api";
import Navbar from "../components/Navbar";

function PostDetail() {
    const [post, setPost] = useState(null);
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");

    const { id } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        api.get(`/posts/${id}`)
            .then(res => setPost(res.data))
            .catch(() => setError("Post not found"));

        if (localStorage.getItem("token")) {
            api.get("/auth/me")
                .then(res => setUser(res.data))
                .catch(() => setUser(null));
        }
    }, [id]);

    const deletePost = async () => {
        if (!window.confirm("Delete this post?")) return;

        try {
            await api.delete(`/posts/${id}`);
            navigate("/blog");

        } catch (err) {
            alert(err.response?.data?.message || "Delete failed");
        }
    };

    const isOwner = user && post &&
        user._id === post.author?._id;

    return (
        <>
            <Navbar />

            <div className="container">
                {error ? (
                    <p>{error}</p>
                ) : !post ? (
                    <p>Loading...</p>
                ) : (
                    <>
                        <h1>{post.title}</h1>

                        <p>By {post.author?.name}</p>

                        {post.image && (
                            <img
                                className="detail-image"
                                src={`${SERVER_URL}${post.image}`}
                                alt={post.title}
                            />
                        )}

                        <p className="post-content">
                            {post.content}
                        </p>

                        {isOwner && (
                            <div className="post-actions">
                                <Link to={`/blog/edit/${id}`}>
                                    Edit Post
                                </Link>

                                <button
                                    className="delete-btn"
                                    onClick={deletePost}
                                >
                                    Delete Post
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
}

export default PostDetail;