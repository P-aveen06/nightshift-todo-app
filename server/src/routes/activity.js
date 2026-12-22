import { Router } from "express";

export function createActivityRouter(activity) {
    const router = Router();
    router.get("/", (request, response) => {
        const { limit: rawLimit, offset: rawOffset, type, todoId: rawTodoId } = request.query;
        const limit = rawLimit === undefined ? 20 : Number(rawLimit);
        const offset = rawOffset === undefined ? 0 : Number(rawOffset);
        const todoId = rawTodoId === undefined ? undefined : Number(rawTodoId);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || (rawTodoId !== undefined && (!Number.isInteger(todoId) || todoId < 1))) {
            return response.status(400).json({ error: "Invalid activity query" });
        }
        const allowed = ["created", "renamed", "completed", "reopened", "deleted"];
        if (type !== undefined && !allowed.includes(type)) return response.status(400).json({ error: "Invalid activity type" });
        const filtered = activity.list().filter((entry) => (type === undefined || entry.type === type) && (todoId === undefined || entry.todoId === todoId));
        return response.json({ items: filtered.slice(offset, offset + limit), total: filtered.length, limit, offset });
    });
    return router;
}
