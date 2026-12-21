import { Router } from "express";

export function createTodosRouter(store) {
    const router = Router();

    router.get("/", (_request, response) => {
        response.json(store.list());
    });

    router.post("/", (request, response) => {
        const { title, tags } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a string" });
        }
        if (tags !== undefined && (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string"))) {
            return response.status(400).json({ error: "Tags must be an array of strings" });
        }
        return response.status(201).json(store.create(title, tags ?? []));
    });

    router.patch("/:id", (request, response) => {
        const { title, done, tags } = request.body ?? {};
        const changes = {};
        if (title !== undefined) {
            if (typeof title !== "string" || title.trim() === "") {
                return response.status(400).json({ error: "Title must be a non-empty string" });
            }
            changes.title = title;
        }
        if (done !== undefined) {
            if (typeof done !== "boolean") {
                return response.status(400).json({ error: "Done must be a boolean" });
            }
            changes.done = done;
        }
        if (tags !== undefined) {
            if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string")) {
                return response.status(400).json({ error: "Tags must be an array of strings" });
            }
            changes.tags = tags;
        }
        return response.json(store.update(Number(request.params.id), changes));
    });

    router.delete("/:id", (request, response) => {
        if (!store.remove(Number(request.params.id))) {
            return response.status(404).json({ error: "Todo not found" });
        }
        return response.status(204).end();
    });

    return router;
}
