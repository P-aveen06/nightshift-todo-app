import { Router } from "express";

export function createTodosRouter(store) {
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
        store.removeCompleted();
        return response.status(200).json({ success: true });
    });

    router.post("/", (request, response) => {
        const { title } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a string" });
        }
        if (title.length > 120) {
            return response.status(400).json({ error: "Title must be 120 characters or fewer" });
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
