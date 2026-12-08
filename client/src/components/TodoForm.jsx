import { useState } from "react";

function TodoForm({ addTodo }) {
    const [title, setTitle] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!title.trim()) return;

        try {
            await addTodo(title);
            setTitle("");
        } catch (err) {
            alert("Failed to add todo");
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <input
                type="text"
                placeholder="Enter your task"
                value={title}
                onChange={e => setTitle(e.target.value)}
            />

            <button type="submit">Add</button>
        </form>
    );
}

export default TodoForm;