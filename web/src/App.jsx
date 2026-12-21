import { useEffect, useState } from "react";
import * as api from "./api.js";
import TodoForm from "./components/TodoForm.jsx";
import TodoFilters from "./components/TodoFilters.jsx";
import TodoItem from "./components/TodoItem.jsx";

function matchesFilter(todo, filter) {
    return filter === "All" || todo.done === (filter === "Done");
}

export default function App() {
    const [todos, setTodos] = useState([]);
    const [filter, setFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const [deletedTodo, setDeletedTodo] = useState(null);

    useEffect(() => {
        let active = true;
        api.listTodos().then((items) => {
            if (active) {
                setTodos(items);
            }
        }).catch((failure) => {
            if (active) {
                setError(failure.message);
            }
        }).finally(() => {
            if (active) {
                setLoading(false);
            }
        });
        return () => {
            active = false;
        };
    }, []);

    async function runChange(change) {
        setError("");
        setPending(true);
        try {
            await change();
            return true;
        } catch (failure) {
            setError(failure.message);
            return false;
        } finally {
            setPending(false);
        }
    }

    function add(title) {
        return runChange(async () => {
            const todo = await api.createTodo(title);
            setTodos((items) => [...items, todo]);
        });
    }

    function toggle(todo) {
        return runChange(async () => {
            const updated = await api.updateTodo(todo.id, { done: !todo.done });
            setTodos((items) => items.map((item) => item.id === updated.id ? updated : item));
        });
    }

    function remove(todo) {
        return runChange(async () => {
            await api.deleteTodo(todo.id);
            setTodos((items) => items.filter((item) => item.id !== todo.id));
            setDeletedTodo(todo);
        });
    }

    async function undoDelete() {
        if (!deletedTodo) return;
        const todo = deletedTodo;
        setDeletedTodo(null);
        await runChange(async () => {
            const restored = await api.restoreTodo(todo.id);
            setTodos((items) => [...items, restored]);
        });
    }

    useEffect(() => {
        if (!deletedTodo) return undefined;
        const id = deletedTodo.id;
        const timer = setTimeout(() => {
            setDeletedTodo(null);
            api.finalizeTodo(id).catch((failure) => setError(failure.message));
        }, 5000);
        return () => clearTimeout(timer);
    }, [deletedTodo]);

    const disabled = loading || pending;
    const visibleTodos = todos.filter((todo) => matchesFilter(todo, filter));

    return (
        <main className="todo-panel">
            <h1>Nightshift</h1>
            <TodoForm onAdd={add} disabled={disabled} />
            <TodoFilters selected={filter} onSelect={setFilter} />
            {error && <p role="alert">{error}</p>}
            {deletedTodo && <div role="status">To-do deleted <button type="button" onClick={undoDelete}>Undo</button></div>}
            <ul className="todo-list">
                {visibleTodos.map((todo) => (
                    <TodoItem
                        key={todo.id}
                        todo={todo}
                        disabled={disabled}
                        onToggle={() => toggle(todo)}
                        onDelete={() => remove(todo)}
                    />
                ))}
            </ul>
            <footer>{todos.length} {todos.length === 1 ? "item" : "items"} left</footer>
        </main>
    );
}
