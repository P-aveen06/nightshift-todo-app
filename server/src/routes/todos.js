import { Router } from "express";
import { validatePatchTitle, validatePostTitle } from "../validate.js";

function validateNote(note) {
    if (note === undefined) return null;
    if (typeof note !== "string") return "Note must be a string";
    if (note.length > 500) return "Note must be 500 characters or fewer";
    return null;
}

function recordUpdate(activity, existing, updated, changes) {
    if (changes.title !== undefined && changes.title !== existing.title) activity.record("renamed", updated, existing.title);
    if (changes.done !== undefined && changes.done !== existing.done) activity.record(changes.done ? "completed" : "reopened", updated);
}

export function createTodosRouter(store, activity) {
    const router = Router();

    router.get("/search", (request, response) => {
        const { q = "", status = "all", sort = "created", order = "desc", page = "1", pageSize = "10" } = request.query;
        const invalid = (name, condition) => condition ? response.status(400).json({ error: name }) : null;
        if (typeof q !== "string") return invalid("q", true);
        if (invalid("status", !["all", "active", "done"].includes(status))) return;
        if (invalid("sort", !["created", "alphabetical"].includes(sort))) return;
        if (invalid("order", !["asc", "desc"].includes(order))) return;
        const numericPage = Number(page);
        const numericPageSize = Number(pageSize);
        if (!/^\d+$/.test(String(page)) || numericPage < 1) return invalid("page", true);
        if (!/^\d+$/.test(String(pageSize)) || numericPageSize < 1 || numericPageSize > 50) return invalid("pageSize", true);
        const sign = order === "asc" ? 1 : -1;
        const filtered = store.list().filter((todo) => (status === "all" || todo.done === (status === "done")) && todo.title.toLocaleLowerCase().includes(q.toLocaleLowerCase()));
        filtered.sort((a, b) => {
            let compared = 0;
            if (sort === "title" || sort === "alphabetical") compared = a.title.localeCompare(b.title);
            if (sort === "created") compared = a.createdAt.localeCompare(b.createdAt);
            if (sort === "due") compared = (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
            if (sort === "priority") {
                const rank = { high: 0, medium: 1, low: 2 };
                compared = (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3);
            }
            return compared ? compared * sign : a.id - b.id;
        });
        const total = filtered.length;
        return response.json({ items: filtered.slice((numericPage - 1) * numericPageSize, numericPage * numericPageSize), total, activeTotal: store.list().filter((todo) => !todo.done).length, page: numericPage, pageSize: numericPageSize, pageCount: Math.ceil(total / numericPageSize) });
    });

    router.get("/", (_request, response) => {
        response.json(store.list());
    });

    router.get("/count", (_request, response) => {
        response.status(200).json({ count: store.list().length });
    });

    router.delete("/", (request, response) => {
        if (request.query.done !== "true") {
            return response.status(400).json({ error: "Done must be true" });
        }
        const completed = store.list().filter((todo) => todo.done);
        store.removeCompleted();
        completed.forEach((todo) => activity.record("deleted", todo));
        return response.status(200).json({ success: true });
    });

    router.post("/", (request, response) => {
        const { title, category, note } = request.body ?? {};
        const titleError = validatePostTitle(title);
        if (titleError) {
            return response.status(400).json({ error: titleError });
        }
        if (category !== undefined && !["Work", "Home", "Other"].includes(category)) {
            return response.status(400).json({ error: "Category must be Work, Home, or Other" });
        }
        const noteError = validateNote(note);
        if (noteError) return response.status(400).json({ error: noteError });
        const todo = store.create(title.trim(), category, note);
        activity.record("created", todo);
        return response.status(201).json(todo);
    });

    router.post("/:id/copy", (request, response) => {
        const original = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!original) return response.status(404).json({ error: "Todo not found" });
        const copy = store.create(`${original.title} (copy)`, original.category);
        original.subtasks.forEach((subtask) => store.addSubtask(copy.id, subtask.title));
        activity.record("created", copy);
        return response.status(201).json(copy);
    });

    router.post("/:id/subtasks", (request, response) => {
        const todo = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!todo) return response.status(404).json({ error: "Todo not found" });
        const { title } = request.body ?? {};
        const titleError = validatePostTitle(title);
        if (titleError) return response.status(400).json({ error: titleError });
        if (todo.subtasks.length >= 20) return response.status(409).json({ error: "Subtask limit reached" });
        if (todo.done) todo.done = false;
        return response.status(201).json(store.addSubtask(todo.id, title));
    });

    router.patch("/:id/subtasks/:subtaskId", (request, response) => {
        const todo = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!todo) return response.status(404).json({ error: "Todo not found" });
        const subtask = todo.subtasks.find((item) => item.id === Number(request.params.subtaskId));
        if (!subtask) return response.status(404).json({ error: "Subtask not found" });
        const { title, done } = request.body ?? {};
        if (title !== undefined) {
            const error = validatePatchTitle(title);
            if (error) return response.status(400).json({ error });
        }
        if (done !== undefined && typeof done !== "boolean") return response.status(400).json({ error: "Done must be a boolean" });
        if (title !== undefined) subtask.title = title;
        if (done !== undefined) subtask.done = done;
        todo.done = todo.subtasks.length > 0 && todo.subtasks.every((item) => item.done);
        return response.json(subtask);
    });

    router.delete("/:id/subtasks/:subtaskId", (request, response) => {
        const todo = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!todo) return response.status(404).json({ error: "Todo not found" });
        const index = todo.subtasks.findIndex((item) => item.id === Number(request.params.subtaskId));
        if (index === -1) return response.status(404).json({ error: "Subtask not found" });
        todo.subtasks.splice(index, 1);
        if (todo.done) todo.done = todo.subtasks.length > 0 && todo.subtasks.every((item) => item.done);
        return response.status(204).end();
    });

    router.patch("/:id", (request, response) => {
        const { title, done, category, note } = request.body ?? {};
        const changes = {};
        if (title !== undefined) {
            const titleError = validatePatchTitle(title);
            if (titleError) {
                return response.status(400).json({ error: titleError });
            }
            changes.title = title.trim();
        }
        if (done !== undefined) {
            if (typeof done !== "boolean") {
                return response.status(400).json({ error: "Done must be a boolean" });
            }
            changes.done = done;
        }
        if (note !== undefined) {
            const noteError = validateNote(note);
            if (noteError) return response.status(400).json({ error: noteError });
            changes.note = note;
        }
        if (category !== undefined) {
            if (!["Work", "Home", "Other"].includes(category)) {
                return response.status(400).json({ error: "Category must be Work, Home, or Other" });
            }
            changes.category = category;
        }
        const id = Number(request.params.id);
        const existing = store.list().find((todo) => todo.id === id);
        if (!existing) return response.status(404).json({ error: "Todo not found" });
        const previous = { ...existing };
        if (changes.done === true) existing.subtasks.forEach((subtask) => { subtask.done = true; });
        const updated = store.update(id, changes);
        recordUpdate(activity, previous, updated, changes);
        return response.json(updated);
    });

    router.delete("/:id", (request, response) => {
        const todo = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!store.moveToTrash(Number(request.params.id))) {
            return response.status(404).json({ error: "Todo not found" });
        }
        activity.record("deleted", todo);
        return response.status(204).end();
    });

    return router;
}
