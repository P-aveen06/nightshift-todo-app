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
    const [theme, setTheme] = useState(() => {
        const savedTheme = window.localStorage.getItem("theme");
        return savedTheme === "dark" || savedTheme === "light" ? savedTheme : "light";
    });

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem("theme", theme);
    }, [theme]);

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

    function remove(id) {
        return runChange(() => api.deleteTodo(id));
    }

    const disabled = loading || pending;
    const visibleTodos = todos.filter((todo) => matchesFilter(todo, filter));

    return (
        <main className="todo-panel">
            <h1>Nightshift</h1>
            <button type="button" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
                {theme === "light" ? "Light" : "Dark"}
            </button>
            <TodoForm onAdd={add} disabled={disabled} />
            <TodoFilters selected={filter} onSelect={setFilter} />
            {error && <p role="alert">{error}</p>}
            <ul className="todo-list">
                {visibleTodos.map((todo) => (
                    <TodoItem
                        key={todo.id}
                        todo={todo}
                        disabled={disabled}
                        onToggle={() => toggle(todo)}
                        onDelete={() => remove(todo.id)}
                    />
                ))}
            </ul>
            <footer>{todos.length} {todos.length === 1 ? "item" : "items"} left</footer>
        </main>
    );
}
