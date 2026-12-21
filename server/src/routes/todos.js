import { Router } from "express";

export function createTodosRouter(store) {
    const router = Router();

    router.get("/", (request, response) => {
        const todos = store.list();
        if (request.query.done === "true") {
            return response.json(todos.filter((todo) => todo.done));
        }
        if (request.query.done === "false") {
            return response.json(todos.filter((todo) => !todo.done));
        }
        return response.json(todos);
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
        const { title, done } = request.body ?? {};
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
