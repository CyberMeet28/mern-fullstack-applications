import TodoItem from "./TodoItem";

function TodoList({ todos, updateTodo, deleteTodo }) {
    return (
        <div className="todo-list">
            {todos.length === 0 && (
                <p>No tasks available</p>
            )}

            {todos.map(todo => (
                <TodoItem
                    key={todo._id}
                    todo={todo}
                    updateTodo={updateTodo}
                    deleteTodo={deleteTodo}
                />
            ))}
        </div>
    );
}

export default TodoList;