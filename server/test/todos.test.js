import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

test("persists creates, updates, and removals across app instances", async (t) => {
    const directory = await mkdtemp(join(tmpdir(), "nightshift-todos-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const persistenceFile = join(directory, "todos.json");
    const firstServer = createApp({ persistenceFile }).listen(0, "127.0.0.1");
    await once(firstServer, "listening");
    const firstRequest = (path = "", options) => fetch(`http://127.0.0.1:${firstServer.address().port}/api/todos${path}`, options);
    const todo = await createTodo(firstRequest, title);
    const updated = await firstRequest(`/${todo.id}`, json("PATCH", { done: true }));
    assert.equal(updated.status, 200);
    await new Promise((resolve, reject) => firstServer.close((error) => error ? reject(error) : resolve()));

    const secondServer = createApp({ persistenceFile }).listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve, reject) => secondServer.close((error) => error ? reject(error) : resolve())));
    await once(secondServer, "listening");
    const secondRequest = (path = "", options) => fetch(`http://127.0.0.1:${secondServer.address().port}/api/todos${path}`, options);
    assert.deepEqual(await (await secondRequest()).json(), [{ ...todo, done: true }]);
    const removed = await secondRequest(`/${todo.id}`, { method: "DELETE" });
    assert.equal(removed.status, 204);

    const thirdServer = createApp({ persistenceFile }).listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve, reject) => thirdServer.close((error) => error ? reject(error) : resolve())));
    await once(thirdServer, "listening");
    const thirdRequest = (path = "", options) => fetch(`http://127.0.0.1:${thirdServer.address().port}/api/todos${path}`, options);
    assert.deepEqual(await (await thirdRequest()).json(), []);
});

test("persists a todo across a real server process restart", async (t) => {
    const directory = await mkdtemp(join(tmpdir(), "nightshift-server-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const persistenceFile = join(directory, "todos.json");
    const portServer = createServer();
    portServer.listen(0, "127.0.0.1");
    await once(portServer, "listening");
    const port = portServer.address().port;
    await new Promise((resolve, reject) => portServer.close((error) => error ? reject(error) : resolve()));

    const launch = async () => {
        const child = spawn(process.execPath, [new URL("../src/index.js", import.meta.url).pathname], {
            env: { ...process.env, PORT: String(port), TODOS_FILE: persistenceFile },
            stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", (chunk) => { output += chunk; });
        await new Promise((resolve, reject) => {
            const onData = (chunk) => {
                output += chunk;
                if (output.includes(`listening on port ${port}`)) {
                    child.stdout.off("data", onData);
                    resolve();
                }
            };
            child.stdout.on("data", onData);
            child.once("error", reject);
            child.once("exit", (code) => reject(new Error(`Server exited early (${code}): ${output}`)));
        });
        return child;
    };
    const stop = async (child) => {
        child.kill();
        await once(child, "exit");
    };

    let child = await launch();
    t.after(() => child?.exitCode === null ? stop(child) : undefined);
    const request = (path = "", options) => fetch(`http://127.0.0.1:${port}/api/todos${path}`, options);
    const todo = await createTodo(request, "Keep this todo");
    await stop(child);
    child = await launch();
    const response = await request();
    assert.equal(response.status, 200);
    const persisted = await response.json();
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].id, todo.id);
    assert.equal(persisted[0].title, todo.title);
    assert.equal(persisted[0].done, todo.done);
});

test("returns a JSON error for malformed JSON", async (t) => {
    const request = await start(t);
    const response = await request("", { ...json("POST", {}), body: "{" });
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
});
