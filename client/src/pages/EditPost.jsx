import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api";
import Navbar from "../components/Navbar";

function EditPost() {
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [image, setImage] = useState(null);
    const [ready, setReady] = useState(false);

    const { id } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        Promise.all([
            api.get(`/posts/${id}`),
            api.get("/auth/me")
        ])
            .then(([postRes, userRes]) => {
                const post = postRes.data;

                if (post.author?._id !== userRes.data._id) {
                    alert("Not allowed");
                    navigate("/blog");
                    return;
                }

                setTitle(post.title);
                setContent(post.content);
                setReady(true);
            })
            .catch(() => {
                alert("Unable to load post");
                navigate("/blog");
            });
    }, [id, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const formData = new FormData();

        formData.append("title", title);
        formData.append("content", content);

        if (image) {
            formData.append("image", image);
        }

        try {
            await api.put(`/posts/${id}`, formData);

            alert("Post updated successfully");
            navigate(`/blog/${id}`);

        } catch (err) {
            alert(err.response?.data?.message || "Update failed");
        }
    };

    return (
        <>
            <Navbar />

            <div className="container">
                <h1>Edit Post</h1>

                {!ready ? (
                    <p>Loading...</p>
                ) : (
                    <form className="blog-form" onSubmit={handleSubmit}>
                        <input
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            required
                        />

                        <textarea
                            value={content}
                            onChange={e => setContent(e.target.value)}
                            required
                        />

                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={e => setImage(e.target.files[0])}
                        />

                        <button type="submit">Update Post</button>
                    </form>
                )}
            </div>
        </>
    );
}

export default EditPost;