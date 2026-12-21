export function createStore() {
    const todos = [];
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
            if (!todo) {
                return false;
            }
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
    };
}
