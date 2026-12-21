import { Router } from "express";

export function createTodosRouter(store) {
    const router = Router();

    router.get("/", (_request, response) => {
        response.json(store.list());
    });

    router.post("/", (request, response) => {
        const { title } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a string" });
        }
        return response.status(201).json(store.create(title));
    });

    router.patch("/:id", (request, response) => {
        const { title, done, position } = request.body ?? {};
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
        if (position !== undefined) {
            if (!Number.isInteger(position) || position < 0) {
                return response.status(400).json({ error: "Position must be a non-negative integer" });
            }
            changes.position = position;
        }
        const updated = store.update(Number(request.params.id), changes);
        if (!updated) {
            return response.status(404).json({ error: "Todo not found" });
        }
        return response.json(updated);
    });

    router.delete("/:id", (request, response) => {
        if (!store.remove(Number(request.params.id))) {
            return response.status(404).json({ error: "Todo not found" });
        }
        return response.status(204).end();
    });

    return router;
}
