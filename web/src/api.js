const endpoint = "/api/todos";

async function request(path = "", options) {
    const response = await fetch(`${endpoint}${path}`, options);
    if (!response.ok) {
        let error = `Request failed (${response.status})`;
        try {
            const body = await response.json();
            if (body?.error) {
                error = body.error;
            }
        } catch {
            // Keep the HTTP error when the response body is not valid JSON.
        }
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
