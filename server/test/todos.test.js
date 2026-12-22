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
    const call = (path = "", options) => fetch(`${base}${path}`, options);
    call.base = base;
    return call;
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

test("searches case-insensitively and paginates with deterministic id ties", async (t) => {
    const request = await start(t);
    await createTodo(request, "Quasar checklist");
    await createTodo(request, "quasar checklist");
    await createTodo(request, "Other task");
    const response = await request("/search?q=QUASAR&page=1&pageSize=1&sort=alphabetical&order=desc");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { items: [{ id: 1, title: "Quasar checklist", done: false, note: "", subtasks: [], createdAt: (await (await request()).json())[0].createdAt }], total: 2, activeTotal: 3, page: 1, pageSize: 1, pageCount: 2 });
    const empty = await request("/search?q=quasar&page=5&pageSize=1");
    assert.deepEqual((await empty.json()).items, []);
});

test("filters by status and sorts created and alphabetical in both directions", async (t) => {
    const request = await start(t);
    await createTodo(request, "Alpha");
    const zulu = await createTodo(request, "Zulu");
    await request(`/${zulu.id}`, json("PATCH", { done: true }));
    const all = async (query) => (await (await request(`/search?${query}`)).json()).items.map((todo) => todo.title);
    assert.deepEqual(await all("status=active&sort=alphabetical&order=asc"), ["Alpha"]);
    assert.deepEqual(await all("status=done"), ["Zulu"]);
    assert.deepEqual(await all("status=all&sort=alphabetical&order=asc"), ["Alpha", "Zulu"]);
    assert.deepEqual(await all("sort=alphabetical&order=desc"), ["Zulu", "Alpha"]);
    assert.deepEqual(await all("sort=created&order=asc"), ["Alpha", "Zulu"]);
    assert.deepEqual(await all("sort=created&order=desc"), ["Zulu", "Alpha"]);
});

test("uses search defaults and returns pagination metadata and full GET array", async (t) => {
    const request = await start(t);
    await createTodo(request, "First");
    await createTodo(request, "Second");
    const defaultResponse = await request("/search");
    const stored = await (await request()).json();
    assert.deepEqual(await defaultResponse.json(), { items: [...stored].reverse(), total: 2, activeTotal: 2, page: 1, pageSize: 10, pageCount: 1 });
    const paged = await request("/search?page=2&pageSize=1&sort=alphabetical&order=asc");
    assert.deepEqual(await paged.json(), { items: [{ ...(await (await request()).json())[1] }], total: 2, activeTotal: 2, page: 2, pageSize: 1, pageCount: 2 });
    const pastEnd = await request("/search?page=4&pageSize=1");
    assert.deepEqual(await pastEnd.json(), { items: [], total: 2, activeTotal: 2, page: 4, pageSize: 1, pageCount: 2 });
    assert.equal((await (await request()).json()).length, 2);
});

test("rejects unsupported search options and caps page size", async (t) => {
    const request = await start(t);
    for (const [query, error] of [["?q=a&q=b", "q"], ["?status=unknown", "status"], ["?sort=priority", "sort"], ["?order=sideways", "order"], ["?page=0", "page"], ["?pageSize=nope", "pageSize"], ["?pageSize=51", "pageSize"]]) {
        const response = await request(`/search${query}`);
        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error });
    }
});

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

test("trims surrounding title spaces on create and rename while preserving internal spaces", async (t) => {
    const request = await start(t);
    const createdResponse = await request("", json("POST", { title: "  Spaces inside a title stay as they are.  " }));
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.equal(created.title, "Spaces inside a title stay as they are.");

    const renamedResponse = await request(`/${created.id}`, json("PATCH", { title: "  Bread and  butter  " }));
    assert.equal(renamedResponse.status, 200);
    assert.equal((await renamedResponse.json()).title, "Bread and  butter");
});

test("rejects whitespace-only titles on create and rename", async (t) => {
    const request = await start(t);
    const created = await request("", json("POST", { title: "   " }));
    assert.equal(created.status, 400);

    const todo = await createTodo(request, "Whole title");
    const renamed = await request(`/${todo.id}`, json("PATCH", { title: "   " }));
    assert.equal(renamed.status, 400);
});

test("creates and lists a to-do", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, title);
    assert.deepEqual(todo, {
        id: 1,
        title,
        done: false,
        note: "",
        subtasks: [],
        createdAt: new Date(todo.createdAt).toISOString(),
    });
    const list = await request();
    assert.deepEqual(await list.json(), [todo]);
});

test("creates, updates, clears, and validates notes", async (t) => {
    const request = await start(t);
    const created = await request("", json("POST", { title, note: "Call before noon" }));
    assert.equal(created.status, 201);
    const todo = await created.json();
    assert.equal(todo.note, "Call before noon");
    const defaultTodo = await createTodo(request, "No note");
    assert.equal(defaultTodo.note, "");

    const set = await request(`/${todo.id}`, json("PATCH", { note: "Bring documents" }));
    assert.equal(set.status, 200);
    assert.equal((await set.json()).note, "Bring documents");
    const cleared = await request(`/${todo.id}`, json("PATCH", { note: "" }));
    assert.equal((await cleared.json()).note, "");

    for (const [method, body] of [["POST", { title: "Invalid note", note: 7 }], ["PATCH", { note: 7 }]]) {
        const response = await request(method === "POST" ? "" : `/${todo.id}`, json(method, body));
        assert.equal(response.status, 400);
        assert.equal(typeof (await response.json()).error, "string");
    }
    const stored = (await (await request()).json()).find((item) => item.id === todo.id);
    assert.equal(stored.note, "");

    const tooLong = await request(`/${todo.id}`, json("PATCH", { note: "a".repeat(501) }));
    assert.deepEqual(await tooLong.json(), { error: "Note must be 500 characters or fewer" });
    const maximum = await request(`/${todo.id}`, json("PATCH", { note: "a".repeat(500) }));
    assert.equal(maximum.status, 200);
    assert.equal((await maximum.json()).note, "a".repeat(500));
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

test("creates and updates categories while supporting uncategorized todos", async (t) => {
    const request = await start(t);
    const createdResponse = await request("", json("POST", { title, category: "Work" }));
    assert.equal(createdResponse.status, 201);
    const todo = await createdResponse.json();
    assert.equal(todo.category, "Work");
    const listed = await request();
    assert.equal((await listed.json())[0].category, "Work");
    const updatedResponse = await request(`/${todo.id}`, json("PATCH", { category: "Home" }));
    assert.equal(updatedResponse.status, 200);
    assert.equal((await updatedResponse.json()).category, "Home");
    const uncategorized = await createTodo(request, "Uncategorized");
    assert.equal(Object.hasOwn(uncategorized, "category"), false);
    const unchanged = await request(`/${uncategorized.id}`, json("PATCH", { done: true }));
    assert.equal(Object.hasOwn(await unchanged.json(), "category"), false);
});

test("copies a to-do with ordered incomplete subtasks and preserves the original", async (t) => {
    const request = await start(t);
    const originalResponse = await request("", json("POST", { title: "Milk", category: "Work" }));
    const original = await originalResponse.json();
    await request(`/${original.id}/subtasks`, json("POST", { title: "Buy oats" }));
    await request(`/${original.id}/subtasks`, json("POST", { title: "Buy milk" }));
    await request(`/${original.id}`, json("PATCH", { done: true }));

    const response = await request(`/${original.id}/copy`, { method: "POST" });
    assert.equal(response.status, 201);
    const copy = await response.json();
    assert.notEqual(copy.id, original.id);
    assert.equal(copy.title, "Milk (copy)");
    assert.equal(copy.category, "Work");
    assert.equal(copy.done, false);
    assert.deepEqual(copy.subtasks.map(({ title, done }) => ({ title, done })), [
        { title: "Buy oats", done: false },
        { title: "Buy milk", done: false },
    ]);
    const list = await (await request()).json();
    assert.deepEqual(list.find((todo) => todo.id === original.id).subtasks.map((item) => item.done), [true, true]);
    assert.equal(list.find((todo) => todo.id === original.id).done, true);
});

test("copying a missing to-do returns a 404 error", async (t) => {
    const request = await start(t);
    const response = await request("/999/copy", { method: "POST" });
    assert.equal(response.status, 404);
    assert.equal(typeof (await response.json()).error, "string");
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

test("restores and permanently deletes trashed items, including missing IDs", async (t) => {
    const request = await start(t);
    const first = await createTodo(request, "Restorable lantern inventory");
    await request(`/${first.id}`, { method: "DELETE" });
    const trashUrl = request.base.replace("/todos", "/trash");
    assert.deepEqual(await (await fetch(`${trashUrl}/999/restore`, { method: "POST" })).json(), { error: "Todo not found" });
    const restoredResponse = await fetch(`${trashUrl}/${first.id}/restore`, { method: "POST" });
    assert.equal(restoredResponse.status, 200);
    assert.equal((await restoredResponse.json()).title, first.title);
    await request(`/${first.id}`, { method: "DELETE" });
    assert.equal((await fetch(`${trashUrl}/999`, { method: "DELETE" })).status, 404);
    assert.equal((await fetch(`${trashUrl}/${first.id}`, { method: "DELETE" })).status, 204);
    const second = await createTodo(request, "Emptyable lantern inventory");
    await request(`/${second.id}`, { method: "DELETE" });
    assert.deepEqual(await (await fetch(trashUrl, { method: "DELETE" })).json(), { success: true, deleted: 1 });
    assert.deepEqual(await (await fetch(trashUrl)).json(), []);
});

test("permanently deletes a trashed item without reusing its ID", async (t) => {
    const request = await start(t);
    const discarded = await createTodo(request, "Discarded orchard notes");
    await request(`/${discarded.id}`, { method: "DELETE" });
    const trashUrl = request.base.replace("/todos", "/trash");
    assert.equal((await (await fetch(trashUrl)).json()).length, 1);
    const deleted = await fetch(`${trashUrl}/${discarded.id}`, { method: "DELETE" });
    assert.equal(deleted.status, 204);
    assert.deepEqual(await (await fetch(trashUrl)).json(), []);
    const next = await createTodo(request, "Replacement orchard notes");
    assert.notEqual(next.id, discarded.id);
});

test("moves deleted and completed items into trash and preserves monotonic IDs", async (t) => {
    const request = await start(t);
    const first = await createTodo(request, "First");
    await request(`/${first.id}`, { method: "DELETE" });
    const trashed = await (await request("/../trash")).json();
    assert.equal(trashed.length, 1);
    assert.equal(trashed[0].id, first.id);
    assert.equal(typeof trashed[0].deletedAt, "string");
    assert.deepEqual(await (await request("/count")).json(), { count: 0 });
    const next = await createTodo(request, "Next");
    assert.equal(next.id, first.id + 1);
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
    assert.match(response.headers.get("content-type"), /application\/json/);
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

test("manages subtasks and automatically synchronizes to-do completion", async (t) => {
    const request = await start(t);
    const todo = await createTodo(request, "Parent");
    const created = await request(`/${todo.id}/subtasks`, json("POST", { title: "Child" }));
    assert.equal(created.status, 201);
    const child = await created.json();
    assert.deepEqual(child, { id: 1, title: "Child", done: false });
    const completed = await request(`/${todo.id}/subtasks/${child.id}`, json("PATCH", { done: true }));
    assert.equal(completed.status, 200);
    assert.equal((await (await request(`/${todo.id}/subtasks/${child.id}`, json("PATCH", { title: "Renamed" }))).json()).title, "Renamed");
    assert.equal((await (await request()).json())[0].done, true);
    const added = await request(`/${todo.id}/subtasks`, json("POST", { title: "Second" }));
    assert.equal(added.status, 201);
    assert.equal((await (await request()).json())[0].done, false);
    const deleted = await request(`/${todo.id}/subtasks/2`, { method: "DELETE" });
    assert.equal(deleted.status, 204);
    const parentDone = await request(`/${todo.id}`, json("PATCH", { done: true }));
    assert.equal((await parentDone.json()).subtasks[0].done, true);
});

test("returns 404 for unknown subtask parents and children, and caps subtask count", async (t) => {
    const request = await start(t);
    assert.equal((await request("/40/subtasks", json("POST", { title: "Missing" }))).status, 404);
    const todo = await createTodo(request, "Parent");
    for (let index = 0; index < 20; index += 1) await request(`/${todo.id}/subtasks`, json("POST", { title: `Child ${index}` }));
    assert.equal((await request(`/${todo.id}/subtasks`, json("POST", { title: "Overflow" }))).status, 409);
    assert.equal((await request(`/${todo.id}/subtasks/99`, json("PATCH", { done: true }))).status, 404);
});

test("returns a JSON error for malformed JSON", async (t) => {
    const request = await start(t);
    const response = await request("", { ...json("POST", {}), body: "{" });
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
});
