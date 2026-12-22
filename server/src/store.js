export function createStore() {
    const todos = [];

    return {
        list() {
            return todos;
        },
        create(title, category) {
            const todo = {
                id: todos.length + 1,
                title,
                done: false,
                createdAt: new Date().toISOString(),
                ...(category === undefined ? {} : { category }),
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
            todos.splice(index, 1);
            return true;
        },
        removeCompleted() {
            const remaining = todos.filter((todo) => !todo.done);
            const removed = todos.length - remaining.length;
            todos.splice(0, todos.length, ...remaining);
            return removed;
        },
    };
}
