import { useState, useEffect } from "react";
import axios from "./api";
import TodoForm from "./components/TodoForm";
import TodoList from "./components/TodoList";
import "./App.css";

const API = "/todos";

function App() {
    const [todos, setTodos] = useState([]);

    // GET todos
    useEffect(() => {
        axios.get(API)
            .then(res => setTodos(res.data))
            .catch(err => console.log(err));
    }, []);

    // POST todo
    const addTodo = async (title) => {
        const res = await axios.post(API, { title });

        setTodos(prev => [...prev, res.data]);
    };

    // PUT todo
    const updateTodo = async (id, data) => {
        const res = await axios.put(`${API}/${id}`, data);

        setTodos(prev => prev.map(todo =>
            todo._id === id ? res.data : todo
        ));
    };

    // DELETE todo
    const deleteTodo = async (id) => {
        await axios.delete(`${API}/${id}`);

        setTodos(prev => prev.filter(todo => todo._id !== id));
    };

    return (
        <div className="container">
            <h1>Todo App</h1>

            <TodoForm addTodo={addTodo} />

            <TodoList
                todos={todos}
                updateTodo={updateTodo}
                deleteTodo={deleteTodo}
            />
        </div>
    );
}

export default App;