const endpoint = "/api/todos";
const trashEndpoint = "/api/trash";
const projectsEndpoint = "/api/projects";

async function request(path = "", options) {
    const response = await fetch(`${endpoint}${path}`, options);
    if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error);
    }
    if (response.status !== 204) {
        return response.json();
    }
}

function jsonOptions(method, body) {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

export function listActivity({ limit = 20, offset = 0, type } = {}) {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (type && type !== "All") params.set("type", type);
    return fetch(`/api/activity?${params}`).then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        return response.json();
    });
}

export function searchTodos(options = {}) {
    const params = new URLSearchParams(Object.entries(options).map(([key, value]) => [key, String(value)]));
    return request(`/search?${params}`);
}

export function listTodos() {
    return request();
}

export function getTodoCount() {
    return request("/count");
}

export function createTodo(title, category, projectId) {
    return request("", jsonOptions("POST", { title, ...(category ? { category } : {}), ...(projectId !== undefined ? { projectId } : {}) }));
}

async function projectRequest(path, options) {
    const response = await fetch(`${projectsEndpoint}${path}`, options);
    if (!response.ok) throw new Error((await response.json()).error);
    if (response.status !== 204) return response.json();
}

export function listProjects() { return projectRequest(""); }
export function createProject(name) { return projectRequest("", jsonOptions("POST", { name })); }
export function updateProject(id, name) { return projectRequest(`/${id}`, jsonOptions("PATCH", { name })); }
export function deleteProject(id) { return projectRequest(`/${id}`, { method: "DELETE" }); }

export function updateTodo(id, changes) {
    return request(`/${id}`, jsonOptions("PATCH", changes));
}

export function createSubtask(todoId, title) {
    return request(`/${todoId}/subtasks`, jsonOptions("POST", { title }));
}

export function updateSubtask(todoId, subtaskId, changes) {
    return request(`/${todoId}/subtasks/${subtaskId}`, jsonOptions("PATCH", changes));
}

export function deleteSubtask(todoId, subtaskId) {
    return request(`/${todoId}/subtasks/${subtaskId}`, { method: "DELETE" });
}

export function deleteTodo(id) {
    return request(`/${id}`, { method: "DELETE" });
}

export function clearCompletedTodos() {
    return request("?done=true", { method: "DELETE" });
}

export function listTrash() {
    return fetch(trashEndpoint).then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        return response.json();
    });
}

export function restoreTodo(id) {
    return fetch(`${trashEndpoint}/${id}/restore`, jsonOptions("POST", {})).then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        return response.json();
    });
}

export function permanentlyDeleteTodo(id) {
    return fetch(`${trashEndpoint}/${id}`, { method: "DELETE" }).then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
    });
}

export function emptyTrash() {
    return fetch(trashEndpoint, { method: "DELETE" }).then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        return response.json();
    });
}
