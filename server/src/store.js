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
                subtasks: [],
                createdAt: new Date().toISOString(),
            };
            todos.push(todo);
            return todo;
        },
        update(id, changes) {
            const todo = todos.find((entry) => entry.id === id);
            return Object.assign(todo, changes);
        },
        createSubtask(id, title) {
            const todo = todos.find((entry) => entry.id === id);
            if (!todo) return undefined;
            const subtask = { id: todo.subtasks.length + 1, title, done: false };
            todo.subtasks.push(subtask);
            return todo;
        },
        updateSubtask(id, subtaskId, changes) {
            const todo = todos.find((entry) => entry.id === id);
            const subtask = todo?.subtasks.find((entry) => entry.id === subtaskId);
            if (!subtask) return undefined;
            Object.assign(subtask, changes);
            return todo;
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
