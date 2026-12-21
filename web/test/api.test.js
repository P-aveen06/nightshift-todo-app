import { afterEach, expect, test, vi } from "vitest";
import { createTodo, deleteTodo, listTodos, updateTodo } from "../src/api.js";

const endpoint = "/api/todos";

afterEach(() => vi.unstubAllGlobals());

test("reads the collection", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listTodos()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(endpoint, undefined);
});

test.each([
    ["POST", endpoint, { title: "Plan the shift" }, () => createTodo("Plan the shift")],
    ["PATCH", `${endpoint}/1`, { done: true }, () => updateTodo(1, { done: true })],
])("sends a JSON %s to %s", async (method, path, body, send) => {
    const todo = { id: 1, title: "Plan the shift", done: true, createdAt: "2026-12-19T00:00:00.000Z" };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(todo));
    vi.stubGlobal("fetch", fetchMock);
    await expect(send()).resolves.toEqual(todo);
    expect(fetchMock).toHaveBeenCalledWith(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
});

test.each([
    ["with a due date", { title: "Plan the shift", dueDate: "2099-12-31" }],
    ["without a due date", { title: "Plan the shift" }],
])("creates and returns a todo %s", async (_description, body) => {
    const todo = { id: 1, ...body, done: false, createdAt: "2026-12-19T00:00:00.000Z" };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(todo));
    vi.stubGlobal("fetch", fetchMock);
    await expect(createTodo(body.title, body.dueDate)).resolves.toEqual(todo);
    expect(fetchMock).toHaveBeenCalledWith(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
});

test("handles a successful delete without a response body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(deleteTodo(1)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${endpoint}/1`, { method: "DELETE" });
});

test("reports a JSON API error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Not found" }, { status: 404 })));
    await expect(listTodos()).rejects.toThrow("Not found");
});
