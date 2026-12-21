import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const staticDir = process.argv.includes("--serve-web")
    ? fileURLToPath(new URL("../../web/dist/", import.meta.url))
    : undefined;

const persistenceFile = process.env.TODOS_FILE
    ?? fileURLToPath(new URL("../data/todos.json", import.meta.url));

createApp({ staticDir, persistenceFile }).listen(port, () => {
    console.log(`Nightshift is listening on port ${port}`);
});
