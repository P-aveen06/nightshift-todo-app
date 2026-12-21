export function createStore() {
    const todos = [];

    return {
        list() {
            return [...todos].sort((left, right) => left.position - right.position);
        },
        create(title) {
            const todo = {
                id: todos.length + 1,
                title,
                done: false,
                position: todos.length,
                createdAt: new Date().toISOString(),
            };
            todos.push(todo);
            return todo;
        },
        update(id, changes) {
            const todo = todos.find((entry) => entry.id === id);
            if (changes.position !== undefined && todo) {
                const ordered = this.list().filter((entry) => entry !== todo);
                ordered.splice(Math.min(changes.position, ordered.length), 0, todo);
                ordered.forEach((entry, position) => { entry.position = position; });
                const otherChanges = { ...changes };
                delete otherChanges.position;
                Object.assign(todo, otherChanges);
                return todo;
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
        removeCompleted() {
            const remaining = todos.filter((todo) => !todo.done);
            const removed = todos.length - remaining.length;
            todos.splice(0, todos.length, ...remaining);
            return removed;
        },
    };
}
