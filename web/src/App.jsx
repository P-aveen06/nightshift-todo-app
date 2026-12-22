import { useEffect, useState } from "react";
import * as api from "./api.js";
import TodoForm from "./components/TodoForm.jsx";
import TodoFilters from "./components/TodoFilters.jsx";
import TodoItem from "./components/TodoItem.jsx";

function matchesFilter(todo, filter) {
    return filter === "All" || todo.done === (filter === "Done");
}

export function sortTodos(todos, sort) {
    const priority = { high: 0, medium: 1, low: 2 };
    return [...todos].sort((a, b) => {
        if (sort === "created") return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        if (sort === "due") {
            const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
            const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
            return aDue - bDue;
        }
        if (sort === "priority") return (priority[String(a.priority || "").toLowerCase()] ?? 3) - (priority[String(b.priority || "").toLowerCase()] ?? 3);
        if (sort === "alphabetical") return a.title.localeCompare(b.title);
        return 0;
    });
}

export default function App() {
    const [todos, setTodos] = useState([]);
    const [count, setCount] = useState(0);
    const [filter, setFilter] = useState("All");
    const [categoryFilter, setCategoryFilter] = useState("All");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("created");
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");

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
        api.getTodoCount().then((total) => {
            if (active) {
                setCount(total.count ?? total);
            }
        }).catch((failure) => {
            if (active) {
                setError(failure.message);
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

    function add(title, category) {
        return runChange(async () => {
            const todo = await api.createTodo(title, category);
            setTodos((items) => [...items, todo]);
            const total = await api.getTodoCount();
            setCount(total.count ?? total);
        });
    }

    function toggle(todo) {
        return runChange(async () => {
            const updated = await api.updateTodo(todo.id, { done: !todo.done });
            setTodos((items) => items.map((item) => item.id === updated.id ? updated : item));
        });
    }

    function remove(id) {
        return runChange(async () => {
            await api.deleteTodo(id);
            setTodos((items) => items.filter((todo) => todo.id !== id));
            const total = await api.getTodoCount();
            setCount(total.count ?? total);
        });
    }

    function clearCompleted() {
        return runChange(async () => {
            await api.clearCompletedTodos();
            setTodos((items) => items.filter((item) => !item.done));
        });
    }

    function markAllDone() {
        return runChange(async () => {
            const incompleteTodos = todos.filter((todo) => !todo.done);
            const updatedTodos = await Promise.all(incompleteTodos.map((todo) =>
                api.updateTodo(todo.id, { done: true }),
            ));
            const updatesById = new Map(updatedTodos.map((todo) => [todo.id, todo]));
            setTodos((items) => items.map((todo) => updatesById.get(todo.id) || todo));
        });
    }

    const disabled = loading || pending;
    const query = search.trim().toLocaleLowerCase();
    const visibleTodos = sortTodos(todos.filter((todo) =>
        matchesFilter(todo, filter) && (categoryFilter === "All" || todo.category === categoryFilter) && (!query || `${todo.title} ${todo.notes || ""}`.toLocaleLowerCase().includes(query)),
    ), sort);

    return (
        <main className="todo-panel">
            <h1>Nightshift</h1>
            <p>Total: {count}</p>
            <TodoForm onAdd={add} disabled={disabled} />
            <TodoFilters selected={filter} onSelect={setFilter} category={categoryFilter} onCategorySelect={setCategoryFilter} search={search} onSearch={setSearch} sort={sort} onSort={setSort} />
            <button type="button" disabled={disabled} onClick={clearCompleted}>Clear completed</button>
            <button type="button" disabled={disabled} onClick={markAllDone}>Mark all done</button>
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
            <footer>
                {todos.filter((todo) => !todo.done).length} {todos.filter((todo) => !todo.done).length === 1 ? "item" : "items"} left
                <span>Made by Nightshift.</span>
            </footer>
        </main>
    );
}
