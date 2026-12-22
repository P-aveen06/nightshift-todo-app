import { afterEach, expect, test, vi } from "vitest";
import { createProject, createSubtask, createTodo, deleteProject, deleteSubtask, deleteTodo, emptyTrash, getTodoCount, listActivity, listProjects, listTodos, listTrash, permanentlyDeleteTodo, restoreTodo, searchTodos, updateProject, updateSubtask, updateTodo } from "../src/api.js";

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
    ["POST", endpoint, { title: "Plan the shift", projectId: null }, () => createTodo("Plan the shift")],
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

test("creates todos with an optional project ID", async () => {
    const todo = { id: 3, title: "Project task", projectId: 2 };
    const fetchMock = vi.fn().mockImplementation(() => Response.json(todo));
    vi.stubGlobal("fetch", fetchMock);
    await expect(createTodo(todo.title, undefined, 2)).resolves.toEqual(todo);
    expect(fetchMock).toHaveBeenCalledWith(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: todo.title, projectId: 2 }) });
    fetchMock.mockClear();
    await createTodo("No project");
    expect(fetchMock).toHaveBeenCalledWith(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "No project", projectId: null }) });
});

test("project APIs use their expected paths, methods, bodies, and response handling", async () => {
    const project = { id: 2, name: "Planning", createdAt: "2026-01-01T00:00:00.000Z" };
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json([project])).mockResolvedValueOnce(Response.json(project)).mockResolvedValueOnce(Response.json({ ...project, name: "Roadmap" })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listProjects()).resolves.toEqual([project]);
    await expect(createProject("Planning")).resolves.toEqual(project);
    await expect(updateProject(2, "Roadmap")).resolves.toEqual({ ...project, name: "Roadmap" });
    await expect(deleteProject(2)).resolves.toBeUndefined();
    expect(fetchMock.mock.calls).toEqual([["/api/projects", undefined], ["/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Planning" }) }], ["/api/projects/2", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Roadmap" }) }], ["/api/projects/2", { method: "DELETE" }]]);
});

test("project API requests report JSON errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Project not found" }, { status: 404 })));
    await expect(listProjects()).rejects.toThrow("Project not found");
});

test("creates, updates, and deletes subtasks with the expected requests", async () => {
    const subtask = { id: 7, title: "Check roster", done: false };
    const fetchMock = vi.fn()
        .mockResolvedValueOnce(Response.json(subtask))
        .mockResolvedValueOnce(Response.json({ ...subtask, title: "Review roster" }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(createSubtask(1, subtask.title)).resolves.toEqual(subtask);
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${endpoint}/1/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: subtask.title }),
    });
    await expect(updateSubtask(1, 7, { title: "Review roster" })).resolves.toEqual({ ...subtask, title: "Review roster" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${endpoint}/1/subtasks/7`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Review roster" }),
    });
    await expect(deleteSubtask(1, 7)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${endpoint}/1/subtasks/7`, { method: "DELETE" });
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

test("calls trash listing, restore, permanent delete, and empty endpoints", async () => {
    const todo = { id: 1, title: "Old", done: false };
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json([todo])).mockResolvedValueOnce(Response.json(todo)).mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(Response.json({ success: true }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listTrash()).resolves.toEqual([todo]);
    await expect(restoreTodo(1)).resolves.toEqual(todo);
    await expect(permanentlyDeleteTodo(1)).resolves.toBeUndefined();
    await expect(emptyTrash()).resolves.toEqual({ success: true });
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual(["/api/trash", "/api/trash/1/restore", "/api/trash/1", "/api/trash"]);
});

test("reports a JSON API error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Not found" }, { status: 404 })));
    await expect(listTodos()).rejects.toThrow("Not found");
});
