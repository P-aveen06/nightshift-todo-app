import { Router } from "express";

export function createTrashRouter(store) {
    const router = Router();
    router.get("/", (_request, response) => response.json(store.trashList()));
    router.post("/:id/restore", (request, response) => {
        const todo = store.restore(Number(request.params.id));
        if (!todo) return response.status(404).json({ error: "Todo not found" });
        return response.json(todo);
    });
    router.delete("/", (_request, response) => response.json({ success: true, deleted: store.emptyTrash() }));
    router.delete("/:id", (request, response) => {
        if (!store.permanentlyDelete(Number(request.params.id))) return response.status(404).json({ error: "Todo not found" });
        return response.status(204).end();
    });
    return router;
}
