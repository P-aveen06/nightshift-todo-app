import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

export function getPersistenceFile(environment = process.env) {
    return environment.TODOS_FILE
        ?? fileURLToPath(new URL("../data/todos.json", import.meta.url));
}

export function startServer(environment = process.env, args = process.argv) {
    const port = Number(environment.PORT ?? 3000);
    const staticDir = args.includes("--serve-web")
        ? fileURLToPath(new URL("../../web/dist/", import.meta.url))
        : undefined;
    const app = createApp({ staticDir, persistenceFile: getPersistenceFile(environment) });
    return app.listen(port, () => {
        console.log(`Nightshift is listening on port ${port}`);
    });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    startServer();
}
