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

    router.post("/:id/subtasks", (request, response) => {
        const { title } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a non-empty string" });
        }
        const todo = store.createSubtask(Number(request.params.id), title);
        return todo ? response.status(201).json(todo) : response.status(404).json({ error: "Todo not found" });
    });

    router.patch("/:id/subtasks/:subtaskId", (request, response) => {
        const { done } = request.body ?? {};
        if (typeof done !== "boolean") {
            return response.status(400).json({ error: "Done must be a boolean" });
        }
        const todo = store.updateSubtask(Number(request.params.id), Number(request.params.subtaskId), { done });
        return todo ? response.json(todo) : response.status(404).json({ error: "Subtask not found" });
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
