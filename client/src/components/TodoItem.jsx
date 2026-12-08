function TodoItem({ todo, updateTodo, deleteTodo }) {

    const handleToggle = async () => {
        try {
            await updateTodo(todo._id, {
                completed: !todo.completed
            });
        } catch (err) {
            alert("Failed to update todo");
        }
    };

    const handleEdit = async () => {
        const title = prompt("Edit task", todo.title);

        if (!title || !title.trim()) return;

        try {
            await updateTodo(todo._id, { title });
        } catch (err) {
            alert("Failed to edit todo");
        }
    };

    const handleDelete = async () => {
        try {
            await deleteTodo(todo._id);
        } catch (err) {
            alert("Failed to delete todo");
        }
    };

    return (
        <div className="todo-item">

            <input
                type="checkbox"
                checked={todo.completed}
                onChange={handleToggle}
            />

            <span className={todo.completed ? "completed" : ""}>
                {todo.title}
            </span>

            <button onClick={handleEdit}>
                Edit
            </button>

            <button onClick={handleDelete} className="delete-btn">
                Delete
            </button>

        </div>
    );
}

export default TodoItem;    