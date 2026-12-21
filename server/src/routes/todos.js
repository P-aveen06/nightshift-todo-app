import { Router } from "express";

export function createTodosRouter(store) {
    const router = Router();

    router.get("/", (_request, response) => {
        response.json(store.list());
    });

    router.post("/", (request, response) => {
        const { title, priority } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a string" });
        }
        if (priority !== undefined && !["low", "medium", "high"].includes(priority)) {
            return response.status(400).json({ error: "Priority must be low, medium, or high" });
        }
        return response.status(201).json(store.create(title, priority));
    });

    router.patch("/:id", (request, response) => {
        const { title, done, priority } = request.body ?? {};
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
        if (priority !== undefined) {
            if (!["low", "medium", "high"].includes(priority)) {
                return response.status(400).json({ error: "Priority must be low, medium, or high" });
            }
            changes.priority = priority;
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
