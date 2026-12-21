export function createStore() {
    const todos = [];

    return {
        list() {
            return [...todos].sort((a, b) => a.position - b.position);
        },
        create(title) {
            const todo = {
                id: todos.length + 1,
                title,
                position: todos.length,
                done: false,
                createdAt: new Date().toISOString(),
            };
            todos.push(todo);
            return todo;
        },
        update(id, changes) {
            const todo = todos.find((entry) => entry.id === id);
            if (!todo) return undefined;

            if (changes.position !== undefined && changes.position !== todo.position) {
                const ordered = this.list();
                const from = ordered.findIndex((entry) => entry.id === id);
                const [moved] = ordered.splice(from, 1);
                const target = Math.min(changes.position, ordered.length);
                ordered.splice(target, 0, moved);
                ordered.forEach((entry, position) => {
                    entry.position = position;
                });
                Object.entries(changes).forEach(([key, value]) => {
                    if (key !== "position") todo[key] = value;
                });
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
    };
}
