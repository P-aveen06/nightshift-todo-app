import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../src/app.js";

const title = "Plan the shift";

async function start(t) {
    const server = createApp().listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}/api/todos`;
    return (path = "", options) => fetch(`${base}${path}`, options);
}

function json(method, body) {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

async function createTodo(request, title) {
    const response = await request("", json("POST", { title }));
    assert.equal(response.status, 201);
    return response.json();
}

test("lists an empty store", async (t) => {
    const request = await start(t);
    const response = await request();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
});

test("creates a to-do with an optional due date", async (t) => {
    const request = await start(t);
    const dueDate = "2099-12-31";
    const response = await request("", json("POST", { title, dueDate }));
    assert.equal(response.status, 201);
    assert.equal((await response.json()).dueDate, dueDate);
});

test("creates and lists a to-do", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    assert.deepEqual(todo, {
        id: 1,
        title,
        done: false,
        createdAt: new Date(todo.createdAt).toISOString(),
    });
    const list = await request();
    assert.deepEqual(await list.json(), [todo]);
});

test("rejects invalid due dates on create and update", async (t) => {
    const request = await start(t);
    const invalidCreate = await request("", json("POST", { title, dueDate: "2099-02-30" }));
    assert.equal(invalidCreate.status, 400);
    assert.deepEqual(await invalidCreate.json(), { error: "Due date must be a valid date" });

    const todo = await createTodo(request, title);
    const invalidUpdate = await request(`/${todo.id}`, json("PATCH", { dueDate: "not-a-date" }));
    assert.equal(invalidUpdate.status, 400);
    assert.deepEqual(await invalidUpdate.json(), { error: "Due date must be a valid date" });
});

test("clears a due date with null on update", async (t) => {
    const request = await start(t);
    const created = await request("", json("POST", { title, dueDate: "2099-12-31" }));
    const todo = await created.json();
    const response = await request(`/${todo.id}`, json("PATCH", { dueDate: null }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ...todo, dueDate: null });
});

test("toggles a to-do and updates its title", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    const path = `/${todo.id}`;
    const toggled = await request(path, json("PATCH", { done: true }));
    assert.equal(toggled.status, 200);
    assert.deepEqual(await toggled.json(), { ...todo, done: true });
    const renamed = await request(path, json("PATCH", { title: "Finish the shift" }));
    assert.equal(renamed.status, 200);
    assert.deepEqual(await renamed.json(), { ...todo, done: true, title: "Finish the shift" });
});

test("deletes a to-do", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    const response = await request(`/${todo.id}`, { method: "DELETE" });
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    const list = await request();
    assert.deepEqual(await list.json(), []);
});

test("returns a JSON 404 when deleting an unknown id", async (t) => {
    const request = await start(t);
    const response = await request("/42", { method: "DELETE" });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Todo not found" });
});

test("rejects empty and whitespace-only titles", async (t) => {
    const request = await start(t);
    const emptyTitle = await request("", json("POST", { title: "" }));
    assert.equal(emptyTitle.status, 400);
    const whitespaceTitle = await request("", json("POST", { title: "   " }));
    assert.equal(whitespaceTitle.status, 400);
});

test("rejects invalid title and done types", async (t) => {
    const request = await start(t);
    const invalidTitle = await request("", json("POST", { title: 42 }));
    assert.equal(invalidTitle.status, 400);
    assert.deepEqual(await invalidTitle.json(), { error: "Title must be a string" });
    const todo = await createTodo(request, title);
    const path = `/${todo.id}`;
    const updateTitle = await request(path, json("PATCH", { title: [] }));
    assert.equal(updateTitle.status, 400);
    assert.deepEqual(await updateTitle.json(), { error: "Title must be a non-empty string" });
    const invalidDone = await request(path, json("PATCH", { done: "true" }));
    assert.equal(invalidDone.status, 400);
    assert.deepEqual(await invalidDone.json(), { error: "Done must be a boolean" });
});

test("returns a JSON error for malformed JSON", async (t) => {
    const request = await start(t);
    const response = await request("", { ...json("POST", {}), body: "{" });
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
});
