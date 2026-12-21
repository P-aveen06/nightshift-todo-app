import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export function createStore({ filePath } = {}) {
    let todos = [];
    if (filePath) {
        try {
            todos = JSON.parse(readFileSync(filePath, "utf8"));
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }
    }

    function save() {
        if (filePath) {
            mkdirSync(dirname(filePath), { recursive: true });
            writeFileSync(filePath, JSON.stringify(todos, null, 2));
        }
    }

    return {
        list() {
            return todos;
        },
        create(title) {
            const todo = {
                id: todos.length + 1,
                title,
                done: false,
                createdAt: new Date().toISOString(),
            };
            todos.push(todo);
            save();
            return todo;
        },
        update(id, changes) {
            const todo = todos.find((entry) => entry.id === id);
            Object.assign(todo, changes);
            save();
            return todo;
        },
        remove(id) {
            const index = todos.findIndex((todo) => todo.id === id);
            if (index === -1) {
                return false;
            }
            todos.splice(index, 1);
            save();
            return true;
        },
        removeCompleted() {
            const remaining = todos.filter((todo) => !todo.done);
            const removed = todos.length - remaining.length;
            todos.splice(0, todos.length, ...remaining);
            if (removed > 0) {
                save();
            }
            return removed;
        },
    };
}
