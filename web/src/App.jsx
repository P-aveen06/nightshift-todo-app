import { useEffect, useState } from "react";
import * as api from "./api.js";
import TodoForm from "./components/TodoForm.jsx";
import TodoFilters from "./components/TodoFilters.jsx";
import TodoItem from "./components/TodoItem.jsx";

function activitySentence(entry) {
    const sentences = {
        created: `Created “${entry.title}”`,
        renamed: `Renamed “${entry.previousTitle}” to “${entry.title}”`,
        completed: `Completed “${entry.title}”`,
        reopened: `Reopened “${entry.title}”`,
        deleted: `Deleted “${entry.title}”`,
    };
    return sentences[entry.type];
}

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
    const [activity, setActivity] = useState([]);
    const [activityTotal, setActivityTotal] = useState(0);
    const [activityType, setActivityType] = useState("All");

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
        Promise.resolve(api.listActivity?.() ?? { items: [], total: 0 }).then((page) => {
            if (active) { setActivity(page.items); setActivityTotal(page.total); }
        }).catch((failure) => { if (active) setError(failure.message); });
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

    async function refreshActivity(type = activityType) {
        const page = await (api.listActivity?.({ limit: 20, offset: 0, type }) ?? { items: [], total: 0 });
        setActivity(page.items);
        setActivityTotal(page.total);
    }

    async function loadMore() {
        const page = await (api.listActivity?.({ limit: 20, offset: activity.length, type: activityType }) ?? { items: [], total: 0 });
        setActivity((items) => [...items, ...page.items]);
        setActivityTotal(page.total);
    }

    async function runChange(change) {
        setError("");
        setPending(true);
        try {
            await change();
            await refreshActivity();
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
            <section aria-label="Activity">
                <h2>Activity</h2>
                <label>Activity type <select value={activityType} onChange={(event) => { const type = event.target.value; setActivityType(type); refreshActivity(type).catch((failure) => setError(failure.message)); }}>
                    <option value="All">All</option><option value="created">Created</option><option value="renamed">Renamed</option><option value="completed">Completed</option><option value="reopened">Reopened</option><option value="deleted">Deleted</option>
                </select></label>
                <ul>{activity.map((entry, index) => <li key={`${entry.id}-${entry.createdAt}-${index}`}>{activitySentence(entry)}</li>)}</ul>
                {activity.length === 0 && <p>No activity yet.</p>}
                {activity.length < activityTotal && <button type="button" onClick={loadMore}>Load more</button>}
            </section>
            <footer>
                {todos.filter((todo) => !todo.done).length} {todos.filter((todo) => !todo.done).length === 1 ? "item" : "items"} left
                <span>Made by Nightshift.</span>
            </footer>
        </main>
    );
}
