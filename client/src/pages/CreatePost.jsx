import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import Navbar from "../components/Navbar";

function CreatePost() {
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [image, setImage] = useState(null);

    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();

        const formData = new FormData();

        formData.append("title", title);
        formData.append("content", content);

        if (image) {
            formData.append("image", image);
        }

        try {
            await api.post("/posts", formData);

            alert("Post created successfully");
            navigate("/blog");

        } catch (err) {
            alert(err.response?.data?.message || "Failed to create post");
        }
    };

    return (
        <>
            <Navbar />

            <div className="container">
                <h1>Create Post</h1>

                <form className="blog-form" onSubmit={handleSubmit}>
                    <input
                        placeholder="Post title"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        required
                    />

                    <textarea
                        placeholder="Write your blog..."
                        value={content}
                        onChange={e => setContent(e.target.value)}
                        required
                    />

                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={e => setImage(e.target.files[0])}
                    />

                    <button type="submit">Publish Post</button>
                </form>
            </div>
        </>
    );
}

export default CreatePost;