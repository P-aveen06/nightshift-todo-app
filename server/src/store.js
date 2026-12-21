import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function createStore(persistenceFile) {
    let todos = [];
    if (persistenceFile) {
        try {
            todos = JSON.parse(readFileSync(persistenceFile, "utf8"));
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }
    }

    function save() {
        if (!persistenceFile) {
            return;
        }
        mkdirSync(dirname(persistenceFile), { recursive: true });
        writeFileSync(persistenceFile, JSON.stringify(todos, null, 2));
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
            const updated = Object.assign(todo, changes);
            save();
            return updated;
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
    };
}
