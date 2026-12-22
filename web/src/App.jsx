import { useEffect, useRef, useState } from "react";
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
    const [projects, setProjects] = useState([]);
    const [projectFilter, setProjectFilter] = useState("All");
    const [count, setCount] = useState(0);
    const [activeCount, setActiveCount] = useState(0);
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
    const [trash, setTrash] = useState([]);
    const [showTrash, setShowTrash] = useState(false);
    const [page, setPage] = useState(1);
    const [pageCount, setPageCount] = useState(1);
    const requestVersion = useRef(0);
    const countRevision = useRef(0);

    useEffect(() => {
        let active = true;
        const version = ++requestVersion.current;
        const timer = setTimeout(() => {
            api.searchTodos({ q: search, status: filter.toLowerCase(), sort, page, pageSize: 10 }).then((result) => {
                if (active && version === requestVersion.current) { setTodos(result.items); setActiveCount(result.activeTotal ?? result.items.filter((todo) => !todo.done).length); setPageCount(Math.max(1, result.pageCount)); }
            }).catch((failure) => {
            if (active && version === requestVersion.current) {
                setError(failure.message);
            }
            }).finally(() => { if (active && version === requestVersion.current) setLoading(false); });
        }, 300);
        Promise.resolve(api.listActivity?.() ?? { items: [], total: 0 }).then((page) => {
            if (active) { setActivity(page.items); setActivityTotal(page.total); }
        }).catch((failure) => { if (active) setError(failure.message); });
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [search, filter, sort, page]);

    useEffect(() => {
        Promise.resolve(api.listProjects?.() ?? []).then(setProjects).catch((failure) => setError(failure.message));
    }, []);

    useEffect(() => {
        const revision = countRevision.current;
        api.getTodoCount().then((total) => {
            if (revision === countRevision.current) setCount(total.count ?? total);
        }).catch((failure) => setError(failure.message));
    }, []);

    async function refreshTrash() {
        setTrash((await api.listTrash()) ?? []);
    }

    async function restore(id) {
        await runChange(async () => {
            const todo = await api.restoreTodo(id);
            requestVersion.current += 1;
            setTrash((items) => items.filter((item) => item.id !== id));
            setTodos((items) => [...items, todo]);
            setCount((value) => value + 1);
            if (!todo.done) setActiveCount((value) => value + 1);
        });
    }

    async function permanentlyDelete(id) {
        await runChange(async () => {
            await api.permanentlyDeleteTodo(id);
            setTrash((items) => items.filter((item) => item.id !== id));
        });
    }

    async function clearTrash() {
        if (!window.confirm("Empty trash permanently?")) return;
        await runChange(async () => {
            await api.emptyTrash();
            setTrash([]);
        });
    }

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

    function add(title, category, projectId) {
        return runChange(async () => {
            countRevision.current += 1;
            const todo = projectId === null || projectId === undefined ? await api.createTodo(title, category) : await api.createTodo(title, category, projectId);
            setTodos((items) => [...items, todo]);
            setCount((value) => value + 1);
            if (!todo.done) setActiveCount((value) => value + 1);
        });
    }

    function toggle(todo) {
        return runChange(async () => {
            const updated = await api.updateTodo(todo.id, { done: !todo.done });
            setTodos((items) => items.map((item) => item.id === updated.id ? updated : item));
        });
    }

    function subtaskChange(todo, action, subtaskId, changes) {
        return runChange(async () => {
            if (action === "create") await api.createSubtask(todo.id, changes.title);
            if (action === "update") await api.updateSubtask(todo.id, subtaskId, changes);
            if (action === "delete") await api.deleteSubtask(todo.id, subtaskId);
            const latest = await api.listTodos();
            setTodos(latest);
        });
    }

    function remove(id) {
        return runChange(async () => {
            countRevision.current += 1;
            await api.deleteTodo(id);
            const removed = todos.find((todo) => todo.id === id);
            setTodos((items) => items.filter((todo) => todo.id !== id));
            if (removed && !removed.done) setActiveCount((value) => Math.max(0, value - 1));
            setCount((value) => Math.max(0, value - 1));
            if (todos.length === 1 && page > 1) setPage((value) => value - 1);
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
            setActiveCount(0);
            const updatesById = new Map(updatedTodos.map((todo) => [todo.id, todo]));
            setTodos((items) => items.map((todo) => updatesById.get(todo.id) || todo));
        });
    }

    const disabled = loading || pending;
    const visibleTodos = todos.filter((todo) => (categoryFilter === "All" || todo.category === categoryFilter) && (projectFilter === "All" || todo.projectId === Number(projectFilter)));

    return (
        <main className="todo-panel">
            <h1>Nightshift</h1>
            <p>Total: {count}</p>
            <button type="button" onClick={() => { const next = !showTrash; setShowTrash(next); if (next) refreshTrash().catch((failure) => setError(failure.message)); }}>Trash ({trash.length})</button>
            {showTrash && <section aria-label="Trash">
                <h2>Trash ({trash.length})</h2>
                <button type="button" disabled={disabled || trash.length === 0} onClick={clearTrash}>Empty trash</button>
                <ul>{trash.map((todo) => <li key={todo.id}>{todo.title} <button type="button" disabled={disabled} onClick={() => restore(todo.id)}>Restore</button> <button type="button" className="delete-button" disabled={disabled} onClick={() => permanentlyDelete(todo.id)}>Delete forever</button></li>)}</ul>
            </section>}
            {/* eslint-disable sonarjs/no-nested-functions */}
            <section aria-label="Projects">
                <h2>Projects</h2>
                <form onSubmit={(event) => { event.preventDefault(); const input = event.currentTarget.elements.projectName; void runChange(async () => { const project = await api.createProject(input.value); setProjects((items) => [...items, project]); input.value = ""; }); }}>
                    <label htmlFor="project-name">Project name</label><input id="project-name" name="projectName" required maxLength="50" disabled={disabled} />
                    <button type="submit" disabled={disabled}>Add project</button>
                </form>
                <ul>{projects.map((project) => <li key={project.id}>{project.name} <button type="button" disabled={disabled} onClick={() => { const name = window.prompt("Project name", project.name); if (name !== null) void runChange(async () => { const updated = await api.updateProject(project.id, name); setProjects((items) => items.map((item) => item.id === updated.id ? updated : item)); }); }}>Rename</button> <button type="button" disabled={disabled} onClick={() => void runChange(async () => { await api.deleteProject(project.id); setProjects((items) => items.filter((item) => item.id !== project.id)); setTodos((items) => items.map((todo) => todo.projectId === project.id ? { ...todo, projectId: null } : todo)); setProjectFilter("All"); })}>Delete</button></li>)}</ul>
            </section>
            {/* eslint-enable sonarjs/no-nested-functions */}
            <TodoForm onAdd={add} disabled={disabled} projects={projects} />
            <label>Project filter <select aria-label="Project filter" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}><option value="All">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <TodoFilters selected={filter} onSelect={(value) => { setFilter(value); setPage(1); }} category={categoryFilter} onCategorySelect={(value) => { setCategoryFilter(value); setPage(1); }} search={search} onSearch={(value) => { setSearch(value); setPage(1); }} sort={sort} onSort={(value) => { setSort(value); setPage(1); }} />
            <button type="button" disabled={disabled} onClick={clearCompleted}>Clear completed</button>
            <button type="button" disabled={disabled} onClick={markAllDone}>Mark all done</button>
            {error && <p role="alert">{error}</p>}
            <ul className="todo-list">
                {visibleTodos.map((todo) => (
                    <TodoItem
                        key={todo.id}
                        todo={todo}
                        projectName={projects.find((project) => project.id === todo.projectId)?.name}
                        disabled={disabled}
                        onToggle={() => toggle(todo)}
                        onDelete={() => remove(todo.id)}
                        onSubtaskChange={subtaskChange.bind(null, todo)}
                    />
                ))}
            </ul>
            <nav aria-label="Pagination">
                <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
                <span>Page {page} of {pageCount}</span>
                <button type="button" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</button>
            </nav>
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
                {activeCount} {activeCount === 1 ? "item" : "items"} left
                <span>Made by Nightshift.</span>
            </footer>
        </main>
    );
}
