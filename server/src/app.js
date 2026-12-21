import express from "express";
import { createStore } from "./store.js";
import { createTodosRouter } from "./routes/todos.js";
import { fileURLToPath } from "node:url";

const defaultDataFile = fileURLToPath(new URL("../data/todos.json", import.meta.url));

export function createApp({ staticDir, dataFile = defaultDataFile } = {}) {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.json());
    app.use("/api/todos", createTodosRouter(createStore({ filePath: dataFile })));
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
