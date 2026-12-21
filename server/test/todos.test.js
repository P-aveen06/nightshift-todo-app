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

test("returns the to-do count for empty and populated stores", async (t) => {
    const request = await start(t);
    const emptyResponse = await request("/count");
    assert.equal(emptyResponse.status, 200);
    assert.deepEqual(await emptyResponse.json(), { count: 0 });

    await createTodo(request, title);
    await createTodo(request, "Another task");
    const populatedResponse = await request("/count");
    assert.equal(populatedResponse.status, 200);
    assert.deepEqual(await populatedResponse.json(), { count: 2 });
});

test("creates and lists a to-do", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    assert.deepEqual(todo, {
        id: 1,
        title,
        done: false,
        position: 0,
        createdAt: new Date(todo.createdAt).toISOString(),
    });
    const list = await request();
    assert.deepEqual(await list.json(), [todo]);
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

test("updates and lists persisted positions in position order", async (t) => {
    const request = await start(t);
    const first = await createTodo(request, "First");
    const second = await createTodo(request, "Second");
    const updated = await request(`/${second.id}`, json("PATCH", { position: 0 }));
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).position, 0);
    const list = await (await request()).json();
    assert.deepEqual(list.map((todo) => todo.id), [second.id, first.id]);
    assert.deepEqual(list.map((todo) => todo.position), [0, 1]);
});

for (const [description, position] of [["negative", -1], ["non-integer", 1.5]]) {
    test(`rejects a ${description} position`, async (t) => {
        const request = await start(t);
        const todo = await createTodo(request, title);
        const response = await request(`/${todo.id}`, json("PATCH", { position }));
        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: "Position must be a non-negative integer" });
    });
}

test("deletes a to-do", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    const response = await request(`/${todo.id}`, { method: "DELETE" });
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    const list = await request();
    assert.deepEqual(await list.json(), []);
});

test("clears completed to-dos while retaining active ones", async (t) => {
    const request = await start(t);
    const completed = await createTodo(request, "Completed");
    const active = await createTodo(request, "Active");
    await request(`/${completed.id}`, json("PATCH", { done: true }));
    const response = await request("?done=true", { method: "DELETE" });
    assert.equal(response.status, 200);
    const list = await request();
    assert.deepEqual(await list.json(), [active]);
});

test("returns a JSON 404 when deleting an unknown id", async (t) => {
    const request = await start(t);
    const response = await request("/42", { method: "DELETE" });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Todo not found" });
});

test("accepts a title of 120 characters and rejects a longer title", async (t) => {
    const request = await start(t);
    const accepted = await request("", json("POST", { title: "x".repeat(120) }));
    assert.equal(accepted.status, 201);
    const rejected = await request("", json("POST", { title: "x".repeat(121) }));
    assert.equal(rejected.status, 400);
});

test("rejects an empty title", async (t) => {
    const request = await start(t);
    const response = await request("", json("POST", { title: "" }));
    assert.equal(response.status, 400);
});

test("rejects a whitespace-only title", async (t) => {
    const request = await start(t);
    const response = await request("", json("POST", { title: "   " }));
    assert.equal(response.status, 400);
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
