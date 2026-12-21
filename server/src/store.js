export function createStore() {
    const todos = [];

    return {
        list() {
            return todos;
        },
        create(title) {
            const todo = {
                id: todos.length + 1,
                title,
                done: false,
                description: "",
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
            todos.splice(index, 1);
            return true;
        },
    };
}
