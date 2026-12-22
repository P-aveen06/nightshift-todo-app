import { Router } from "express";
import { validatePatchTitle, validatePostTitle } from "../validate.js";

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
        if (invalid("sort", !["created", "title", "id", "due", "priority", "alphabetical"].includes(sort))) return;
        if (invalid("order", !["asc", "desc"].includes(order))) return;
        const numericPage = Number(page);
        const numericPageSize = Number(pageSize);
        if (!/^\\d+$/.test(String(page)) || numericPage < 1) return invalid("page", true);
        if (!/^\\d+$/.test(String(pageSize)) || numericPageSize < 1 || numericPageSize > 100) return invalid("pageSize", true);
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
            return (compared || a.id - b.id) * sign;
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
        const { title, category } = request.body ?? {};
        const titleError = validatePostTitle(title);
        if (titleError) {
            return response.status(400).json({ error: titleError });
        }
        if (category !== undefined && !["Work", "Home", "Other"].includes(category)) {
            return response.status(400).json({ error: "Category must be Work, Home, or Other" });
        }
        const todo = store.create(title, category);
        activity.record("created", todo);
        return response.status(201).json(todo);
    });

    router.patch("/:id", (request, response) => {
        const { title, done, category } = request.body ?? {};
        const changes = {};
        if (title !== undefined) {
            const titleError = validatePatchTitle(title);
            if (titleError) {
                return response.status(400).json({ error: titleError });
            }
            changes.title = title;
        }
        if (done !== undefined) {
            if (typeof done !== "boolean") {
                return response.status(400).json({ error: "Done must be a boolean" });
            }
            changes.done = done;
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
        const updated = store.update(id, changes);
        recordUpdate(activity, previous, updated, changes);
        return response.json(updated);
    });

    router.delete("/:id", (request, response) => {
        const todo = store.list().find((entry) => entry.id === Number(request.params.id));
        if (!store.remove(Number(request.params.id))) {
            return response.status(404).json({ error: "Todo not found" });
        }
        activity.record("deleted", todo);
        return response.status(204).end();
    });

    return router;
}
