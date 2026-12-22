import { afterEach, expect, test, vi } from "vitest";
import { createTodo, deleteTodo, getTodoCount, listActivity, listTodos, searchTodos, updateTodo } from "../src/api.js";

const endpoint = "/api/todos";

afterEach(() => vi.unstubAllGlobals());

test("reads the collection", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listTodos()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(endpoint, undefined);
});

test("searchTodos targets the search endpoint and serializes options", async () => {
    const result = { items: [], total: 0, page: 2, pageSize: 5, pageCount: 0 };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(result));
    vi.stubGlobal("fetch", fetchMock);
    await expect(searchTodos({ q: "plan shift", status: "active", sort: "alphabetical", order: "asc", page: 2, pageSize: 5 })).resolves.toEqual(result);
    expect(fetchMock).toHaveBeenCalledWith(`${endpoint}/search?q=plan+shift&status=active&sort=alphabetical&order=asc&page=2&pageSize=5`, undefined);
});

test("reads the todo count", async () => {
    const count = { count: 3 };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(count));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getTodoCount()).resolves.toEqual(count);
    expect(fetchMock).toHaveBeenCalledWith(`${endpoint}/count`, undefined);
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

test("handles a successful delete without a response body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(deleteTodo(1)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${endpoint}/1`, { method: "DELETE" });
});

test("listActivity builds the default query and parses a successful JSON response", async () => {
    const page = { items: [], total: 0 };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(page));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listActivity()).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenCalledWith("/api/activity?limit=20&offset=0");
});

test("listActivity includes a requested type in its query", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [], total: 0 })));
    await listActivity({ type: "completed" });
    expect(fetch).toHaveBeenCalledWith("/api/activity?limit=20&offset=0&type=completed");
});

test("listActivity rejects when the API response is not OK", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Activity unavailable" }, { status: 500 })));
    await expect(listActivity()).rejects.toThrow("Activity unavailable");
});

test("reports a JSON API error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Not found" }, { status: 404 })));
    await expect(listTodos()).rejects.toThrow("Not found");
});
