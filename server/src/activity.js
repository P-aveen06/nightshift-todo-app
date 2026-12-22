export function createActivity() {
    let nextId = 1;
    const entries = [];
    return {
        record(type, todo, previousTitle) {
            entries.unshift({
                id: nextId++, type, todoId: todo.id, title: todo.title,
                ...(previousTitle === undefined ? {} : { previousTitle }),
                createdAt: new Date().toISOString(),
            });
            if (entries.length > 500) entries.length = 500;
        },
        list() { return entries; },
    };
}
