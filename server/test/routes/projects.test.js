import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../../src/app.js";

async function start(t) {
    const server = createApp().listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    await once(server, "listening");
    return (path = "", options) => fetch(`http://127.0.0.1:${server.address().port}/api/projects${path}`, options);
}

const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("lists, creates, renames, and deletes projects", async (t) => {
    const request = await start(t);
    assert.deepEqual(await (await request()).json(), []);
    const createdResponse = await request("", json("POST", { name: " Planning " }));
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.deepEqual(created, { id: 1, name: "Planning", createdAt: created.createdAt });
    assert.equal(typeof created.createdAt, "string");
    assert.deepEqual(await (await request()).json(), [created]);
    const renamedResponse = await request(`/${created.id}`, json("PATCH", { name: "Roadmap" }));
    assert.equal(renamedResponse.status, 200);
    assert.equal((await renamedResponse.json()).name, "Roadmap");
    const deleted = await request(`/${created.id}`, { method: "DELETE" });
    assert.equal(deleted.status, 204);
    assert.equal(await deleted.text(), "");
    const missing = await request(`/${created.id}`, { method: "DELETE" });
    assert.equal(missing.status, 404);
});

test("validates unique project names on creation and rename", async (t) => {
    const request = await start(t);
    for (const name of [undefined, "", "   ", 42, "x".repeat(51)]) {
        assert.equal((await request("", json("POST", { name }))).status, 400);
    }
    const first = await (await request("", json("POST", { name: "Planning" }))).json();
    assert.equal((await request("", json("POST", { name: "planning" }))).status, 409);
    for (const name of [undefined, " ", false, "x".repeat(51)]) {
        assert.equal((await request(`/${first.id}`, json("PATCH", { name }))).status, 400);
    }
    const second = await (await request("", json("POST", { name: "Roadmap" }))).json();
    assert.equal((await request(`/${second.id}`, json("PATCH", { name: "PLANNING" }))).status, 409);
    assert.equal((await request("/999", json("PATCH", { name: "Missing" }))).status, 404);
});

test("deleting a project clears assigned todo project IDs", async (t) => {
    const request = await start(t);
    const project = await (await request("", json("POST", { name: "Planning" }))).json();
    const response = await request();
    const todos = response.url.replace("/api/projects", "/api/todos");
    const todoResponse = await fetch(todos, json("POST", { title: "Review", projectId: project.id }));
    assert.equal(todoResponse.status, 201);
    assert.equal((await request(`/${project.id}`, { method: "DELETE" })).status, 204);
    assert.equal((await (await fetch(todos)).json())[0].projectId, null);
});
