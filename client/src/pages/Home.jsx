import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api, { SERVER_URL } from "../api";
import Navbar from "../components/Navbar";

function Home() {
    const [posts, setPosts] = useState([]);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        const timer = setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                const res = await api.get("/posts", {
                    params: {
                        search,
                        page,
                        limit: 5
                    },
                    signal: controller.signal
                });

                setPosts(res.data.posts);
                setTotalPages(res.data.totalPages);

            } catch (err) {
                if (!controller.signal.aborted) {
                    setError("Failed to load posts");
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 400);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [search, page]);

    return (
        <>
            <Navbar />

            <div className="blog-container">
                <h1>Blog Posts</h1>

                <input
                    className="search-input"
                    placeholder="Search blogs..."
                    value={search}
                    onChange={e => {
                        setSearch(e.target.value);
                        setPage(1);
                    }}
                />

                {loading && <p>Loading...</p>}
                {error && <p>{error}</p>}

                {!loading && !error && posts.length === 0 && (
                    <p>No posts available</p>
                )}

                <div className="blog-grid">
                    {posts.map(post => (
                        <div className="blog-card" key={post._id}>

                            {post.image && (
                                <img
                                    src={`${SERVER_URL}${post.image}`}
                                    alt={post.title}
                                />
                            )}

                            <h2>{post.title}</h2>

                            <p>By {post.author?.name}</p>

                            <p>{post.content.slice(0, 100)}...</p>

                            <Link to={`/blog/${post._id}`}>
                                Read More
                            </Link>
                        </div>
                    ))}
                </div>

                <div className="pagination">
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                    >
                        Previous
                    </button>

                    <span>{page} / {totalPages || 1}</span>

                    <button
                        disabled={page >= totalPages}
                        onClick={() => setPage(page + 1)}
                    >
                        Next
                    </button>
                </div>
            </div>
        </>
    );
}

export default Home;