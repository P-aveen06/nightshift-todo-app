import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "../src/store.js";

test("updates an existing project and returns null for a missing ID", () => {
    const store = createStore();
    const project = store.createProject("Planning");

    assert.equal(store.updateProject(project.id, "Roadmap"), project);
    assert.equal(project.name, "Roadmap");
    assert.equal(store.updateProject(999, "Missing"), null);
});

test("deletes an existing project, clears todo assignments, and returns false for a missing ID", () => {
    const store = createStore();
    const project = store.createProject("Planning");
    const assignedTodo = store.create("Review plan", undefined, project.id);
    const unassignedTodo = store.create("Other task");

    assert.equal(store.deleteProject(project.id), true);
    assert.deepEqual(store.projectsList(), []);
    assert.equal(assignedTodo.projectId, null);
    assert.equal(unassignedTodo.projectId, null);
    assert.equal(store.deleteProject(project.id), false);
});
