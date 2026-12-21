import { useEffect, useState } from "react";
import * as api from "./api.js";
import TodoForm from "./components/TodoForm.jsx";
import TodoFilters from "./components/TodoFilters.jsx";
import TodoItem from "./components/TodoItem.jsx";

function matchesFilter(todo, filter) {
    return filter === "All" || todo.done === (filter === "Done");
}

function parseCsv(text) {
    const rows = text.trim().split(/\r?\n/).map((line) => {
        const fields = [];
        let field = "";
        let quoted = false;
        for (let index = 0; index < line.length; index += 1) {
            const character = line[index];
            if (character === '"' && line[index + 1] === '"' && quoted) {
                field += '"';
                index += 1;
            } else if (character === '"') {
                quoted = !quoted;
            } else if (character === "," && !quoted) {
                fields.push(field);
                field = "";
            } else {
                field += character;
            }
        }
        if (quoted) throw new Error("Invalid CSV: unmatched quote");
        fields.push(field);
        return fields;
    });
    const header = rows.shift()?.map((value) => value.trim().toLowerCase());
    if (!header || !header.includes("title") || !header.includes("done")) {
        throw new Error('CSV must have "title,done" columns.');
    }
    return rows.filter((row) => row.some(Boolean)).map((row) => ({
        title: row[header.indexOf("title")],
        done: ["true", "1", "yes"].includes((row[header.indexOf("done")] || "").trim().toLowerCase()),
    }));
}

function validateTasks(tasks) {
    if (!Array.isArray(tasks) || tasks.length === 0 || tasks.some((task) =>
        !task || typeof task.title !== "string" || !task.title.trim() || typeof task.done !== "boolean")) {
        throw new Error("File must contain tasks with a non-empty title and a boolean done value.");
    }
    return tasks;
}

function csvContent(todos) {
    const rows = todos.map(({ title, done }) => `"${title.replaceAll('"', '""')}",${done}`);
    return ["title,done", ...rows].join("\n");
}

function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

export default function App() {
    const [todos, setTodos] = useState([]);
    const [filter, setFilter] = useState("All");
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

    async function importFile(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        setPending(true);
        try {
            const text = await file.text();
            const tasks = validateTasks(file.name.toLowerCase().endsWith(".csv")
                ? parseCsv(text)
                : JSON.parse(text));
            const created = [];
            for (const task of tasks) {
                let todo = await api.createTodo(task.title.trim());
                if (task.done) todo = await api.updateTodo(todo.id, { done: true });
                created.push(todo);
            }
            setTodos((items) => [...items, ...created]);
        } catch (failure) {
            setError(failure instanceof SyntaxError ? "Invalid JSON file." : failure.message);
        } finally {
            setPending(false);
        }
    }

    const disabled = loading || pending;
    const visibleTodos = todos.filter((todo) => matchesFilter(todo, filter));

    return (
        <main className="todo-panel">
            <h1>Nightshift</h1>
            <TodoForm onAdd={add} disabled={disabled} />
            <TodoFilters selected={filter} onSelect={setFilter} />
            <section className="todo-transfer" aria-label="Import and export">
                <button type="button" disabled={disabled} onClick={() => download(
                    "todos.json", JSON.stringify(todos.map(({ title, done }) => ({ title, done })), null, 2), "application/json",
                )}>Export JSON</button>
                <button type="button" disabled={disabled} onClick={() => download(
                    "todos.csv", csvContent(todos), "text/csv",
                )}>Export CSV</button>
                <label htmlFor="todo-import">Import</label>
                <input id="todo-import" type="file" accept=".json,.csv,application/json,text/csv" disabled={disabled} onChange={importFile} />
                <p className="transfer-hint">JSON: an array of {`{"title":"Task","done":false}`} objects. CSV: title,done columns; done is true or false.</p>
            </section>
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
