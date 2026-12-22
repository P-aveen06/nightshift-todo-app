import { Router } from "express";
import { validatePatchTitle, validatePostTitle } from "../validate.js";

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
        const { title, category } = request.body ?? {};
        const titleError = validatePostTitle(title);
        if (titleError) {
            return response.status(400).json({ error: titleError });
        }
        if (category !== undefined && !["Work", "Home", "Other"].includes(category)) {
            return response.status(400).json({ error: "Category must be Work, Home, or Other" });
        }
        return response.status(201).json(store.create(title, category));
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
