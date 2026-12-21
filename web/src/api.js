const endpoint = "/api/todos";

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

export function listTodos() {
    return request();
}

export function createTodo(title) {
    return request("", jsonOptions("POST", { title }));
}

export function updateTodo(id, changes) {
    return request(`/${id}`, jsonOptions("PATCH", changes));
}

export function deleteTodo(id) {
    return request(`/${id}`, { method: "DELETE" });
}

export function restoreTodo(id) {
    return request(`/${id}/restore`, jsonOptions("POST", {}));
}

export function finalizeTodo(id) {
    return request(`/${id}/finalize`, { method: "DELETE" });
}
