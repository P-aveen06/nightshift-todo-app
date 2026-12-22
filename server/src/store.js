export function createStore() {
    const todos = [];
    const trash = [];
    const projects = [];
    let nextId = 1;
    let nextProjectId = 1;

    return {
        list() {
            return todos;
        },
        create(title, category, projectId = null) {
            const todo = {
                id: nextId++,
                title,
                ...(projectId === null ? {} : { projectId }),
                done: false,
                subtasks: [],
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
        projectsList() { return projects; },
        createProject(name) {
            const project = { id: nextProjectId++, name, createdAt: new Date().toISOString() };
            projects.push(project);
            return project;
        },
        updateProject(id, name) {
            const project = projects.find((entry) => entry.id === id);
            if (!project) return null;
            project.name = name;
            return project;
        },
        deleteProject(id) {
            const index = projects.findIndex((entry) => entry.id === id);
            if (index === -1) return false;
            projects.splice(index, 1);
            [...todos, ...trash].forEach((todo) => { if (todo.projectId === id) todo.projectId = null; });
            return true;
        },
        addSubtask(todoId, title) {
            const todo = todos.find((entry) => entry.id === todoId);
            const subtask = { id: todo.subtasks.reduce((max, item) => Math.max(max, item.id), 0) + 1, title, done: false };
            todo.subtasks.push(subtask);
            return subtask;
        },
        trashList() {
            return [...trash].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
        },
        moveToTrash(id) {
            const index = todos.findIndex((todo) => todo.id === id);
            if (index === -1) return false;
            const [todo] = todos.splice(index, 1);
            trash.push({ ...todo, deletedAt: new Date().toISOString() });
            return true;
        },
        restore(id) {
            const index = trash.findIndex((todo) => todo.id === id);
            if (index === -1) return false;
            const [todo] = trash.splice(index, 1);
            const restored = { ...todo };
            delete restored.deletedAt;
            todos.push(restored);
            return restored;
        },
        permanentlyDelete(id) {
            const index = trash.findIndex((todo) => todo.id === id);
            if (index === -1) return false;
            trash.splice(index, 1);
            return true;
        },
        emptyTrash() {
            const removed = trash.length;
            trash.splice(0, trash.length);
            return removed;
        },
        removeCompleted() {
            const completed = todos.filter((todo) => todo.done);
            completed.forEach((todo) => this.moveToTrash(todo.id));
            return completed.length;
        },
    };
}
