import { Router } from "express";

function isDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
        new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function createTodosRouter(store) {
    const router = Router();

    router.get("/", (_request, response) => {
        response.json(store.list());
    });

    router.post("/", (request, response) => {
        const { title, dueDate } = request.body ?? {};
        if (typeof title !== "string" || title.trim() === "") {
            return response.status(400).json({ error: "Title must be a string" });
        }
        if (dueDate !== undefined && !isDate(dueDate)) {
            return response.status(400).json({ error: "Due date must be a valid date" });
        }
        return response.status(201).json(store.create(title, dueDate));
    });

    router.patch("/:id", (request, response) => {
        const { title, done, dueDate } = request.body ?? {};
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
        if (dueDate !== undefined) {
            if (dueDate !== null && !isDate(dueDate)) {
                return response.status(400).json({ error: "Due date must be a valid date" });
            }
            changes.dueDate = dueDate;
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
