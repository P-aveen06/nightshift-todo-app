import express from "express";
import { createStore } from "./store.js";
import { createTodosRouter } from "./routes/todos.js";
import { createActivity } from "./activity.js";
import { createActivityRouter } from "./routes/activity.js";

export function createApp({ staticDir } = {}) {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.json());
    const activity = createActivity();
    app.use("/api/todos", createTodosRouter(createStore(), activity));
    app.use("/api/activity", createActivityRouter(activity));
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
