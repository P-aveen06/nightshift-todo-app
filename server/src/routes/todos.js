import { Router } from "express";
import { validatePatchTitle, validatePostTitle } from "../validate.js";

function recordUpdate(activity, existing, updated, changes) {
    if (changes.title !== undefined && changes.title !== existing.title) activity.record("renamed", updated, existing.title);
    if (changes.done !== undefined && changes.done !== existing.done) activity.record(changes.done ? "completed" : "reopened", updated);
}

export function createTodosRouter(store, activity) {
    const router = Router();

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
