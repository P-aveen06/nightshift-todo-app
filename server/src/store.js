export function createStore() {
    const todos = [];
    const pendingDeletes = new Map();
    let nextId = 1;

    return {
        list() {
            return todos;
        },
        create(title) {
            const todo = {
                id: nextId++,
                title,
                done: false,
                createdAt: new Date().toISOString(),
            };
            todos.push(todo);
            return todo;
        },
        update(id, changes) {
            const todo = todos.find((entry) => entry.id === id);
            return Object.assign(todo, changes);
        },
        remove(id) {
            const index = todos.findIndex((todo) => todo.id === id);
            if (index === -1) {
                return false;
            }
            const [todo] = todos.splice(index, 1);
            pendingDeletes.set(id, todo);
            return true;
        },
        restore(id) {
            const todo = pendingDeletes.get(id);
            if (!todo) return false;
            pendingDeletes.delete(id);
            todos.push(todo);
            return todo;
        },
        finalize(id) {
            return pendingDeletes.delete(id);
        },
    };
}
