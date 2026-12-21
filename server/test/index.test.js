import assert from "node:assert/strict";
import { test } from "node:test";
import { getPersistenceFile } from "../src/index.js";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("startup uses the persistence path provided through TODOS_FILE", () => {
    const persistenceFile = join(tmpdir(), "isolated-todos.json");
    assert.equal(getPersistenceFile({ TODOS_FILE: persistenceFile }), persistenceFile);
});

test("startup uses the default persistence path when TODOS_FILE is absent", () => {
    assert.equal(
        getPersistenceFile({}),
        fileURLToPath(new URL("../data/todos.json", new URL("../src/index.js", import.meta.url))),
    );
});
