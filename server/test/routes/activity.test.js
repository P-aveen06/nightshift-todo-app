import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../../src/app.js";

async function start(t) {
    const server = createApp().listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    await once(server, "listening");
    return (path = "", options) => fetch(`http://127.0.0.1:${server.address().port}/api${path}`, options);
}

const post = (title) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });

async function makeTodo(request, title) {
    const response = await request("/todos", post(title));
    assert.equal(response.status, 201);
    return response.json();
}

test("Activity GET returns entries and total with default pagination", async (t) => {
    const request = await start(t);
    const todo = await makeTodo(request, "Activity");
    const response = await request("/activity");
    assert.equal(response.status, 200);
    const page = await response.json();
    assert.equal(page.total, 1);
    assert.equal(page.limit, 20);
    assert.equal(page.offset, 0);
    assert.equal(page.items[0].type, "created");
    assert.equal(page.items[0].todoId, todo.id);
});

test("Activity GET filters by type and todoId, paginates newest first", async (t) => {
    const request = await start(t);
    const first = await makeTodo(request, "First");
    const second = await makeTodo(request, "Second");
    const completed = await request(`/todos/${first.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: true }) });
    assert.equal(completed.status, 200);
    const all = await (await request("/activity?limit=2&offset=1")).json();
    assert.equal(all.total, 3);
    assert.equal(all.items.length, 2);
    assert.equal(all.items[0].todoId, second.id);
    const filtered = await (await request(`/activity?type=completed&todoId=${first.id}`)).json();
    assert.equal(filtered.total, 1);
    assert.equal(filtered.items[0].type, "completed");
    const newest = await (await request("/activity?limit=1")).json();
    assert.equal(newest.items[0].todoId, first.id);
    assert.notEqual(newest.items[0].todoId, second.id);
});

test("Activity GET rejects invalid query values with 400", async (t) => {
    const request = await start(t);
    for (const query of ["limit=0", "limit=101", "offset=-1", "todoId=0", "todoId=bad", "type=unknown"]) {
        assert.equal((await request(`/activity?${query}`)).status, 400, query);
    }
});

test("activity store retains no more than 500 newest entries", async (t) => {
    const request = await start(t);
    for (let index = 0; index < 505; index += 1) await makeTodo(request, `Task ${index}`);
    const page = await (await request("/activity?limit=100")).json();
    assert.equal(page.total, 500);
    assert.equal(page.items[0].title, "Task 504");
    assert.equal(page.items.at(-1).title, "Task 405");
});
