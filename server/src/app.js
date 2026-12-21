import express from "express";
import { createStore } from "./store.js";
import { createTodosRouter } from "./routes/todos.js";
import packageJson from "../package.json" with { type: "json" };

export function createApp({ staticDir } = {}) {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.json());
    app.use("/api/todos", createTodosRouter(createStore()));
    app.get("/api/health", (_request, response) => {
        response.json({
            status: "ok",
            version: packageJson.version,
            uptime: process.uptime(),
        });
    });
    app.use("/api", (_request, response) => {
        response.status(404).json({ error: "Not found" });
    });

    if (staticDir) {
        app.use(express.static(staticDir));
    }

    app.use((_request, response) => {
        response.status(404).json({ error: "Not found" });
    });
    app.use((error, _request, response, next) => {
        if (response.headersSent) {
            return next(error);
        }
        const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
            ? error.status
            : 500;
        const message = status === 500 ? "Internal server error" : error.message;
        return response.status(status).json({ error: message });
    });

    return app;
}
