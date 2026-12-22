import { Router } from "express";

function validName(name) {
    return typeof name === "string" && name.trim().length > 0 && name.trim().length <= 50;
}

export function createProjectsRouter(store) {
    const router = Router();
    router.get("/", (_request, response) => response.json(store.projectsList()));
    router.post("/", (request, response) => {
        const name = request.body?.name;
        if (!validName(name)) return response.status(400).json({ error: "Name must be a non-empty string of at most 50 characters" });
        const normalized = name.trim();
        if (store.projectsList().some((project) => project.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) return response.status(409).json({ error: "Project name already exists" });
        return response.status(201).json(store.createProject(normalized));
    });
    router.patch("/:id", (request, response) => {
        const id = Number(request.params.id);
        if (!store.projectsList().some((project) => project.id === id)) return response.status(404).json({ error: "Project not found" });
        const name = request.body?.name;
        if (!validName(name)) return response.status(400).json({ error: "Name must be a non-empty string of at most 50 characters" });
        const normalized = name.trim();
        if (store.projectsList().some((project) => project.id !== id && project.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) return response.status(409).json({ error: "Project name already exists" });
        return response.json(store.updateProject(id, normalized));
    });
    router.delete("/:id", (request, response) => {
        if (!store.deleteProject(Number(request.params.id))) return response.status(404).json({ error: "Project not found" });
        return response.status(204).end();
    });
    return router;
}
