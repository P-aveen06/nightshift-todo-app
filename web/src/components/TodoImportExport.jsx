function csvCell(value) {
    return `"${String(value).replaceAll('"', '""')}"`;
}

function parseCsvRow(text) {
    const values = [];
    let value = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
        const character = text[index];
        if (character === '"' && quoted && text[index + 1] === '"') {
            value += '"';
            index += 1;
        } else if (character === '"') {
            quoted = !quoted;
        } else if (character === "," && !quoted) {
            values.push(value);
            value = "";
        } else {
            value += character;
        }
    }
    values.push(value);
    return values;
}

function parseCsv(text) {
    const rows = text.trimEnd().split(/\r?\n/).map(parseCsvRow);
    const [header, ...data] = rows;
    if (!header) return [];
    const titleIndex = header.findIndex((item) => item.trim().toLowerCase() === "title");
    if (titleIndex < 0) throw new Error("CSV file must include a title column");
    return data.map((values) => ({ title: values[titleIndex] }));
}

function exportFile(todos, format) {
    const content = format === "json"
        ? JSON.stringify(todos, null, 2)
        : ["title,done", ...todos.map((todo) => `${csvCell(todo.title)},${todo.done}`)].join("\n");
    const blob = new Blob([content], { type: format === "json" ? "application/json" : "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `todos.${format}`;
    link.click();
    URL.revokeObjectURL(url);
}

function importedTitles(text, fileName) {
    let records;
    if (fileName.toLowerCase().endsWith(".csv")) {
        records = parseCsv(text);
    } else {
        const parsed = JSON.parse(text);
        records = Array.isArray(parsed) ? parsed : parsed.todos;
    }
    if (!Array.isArray(records)) throw new Error("Import file must contain a list of tasks");
    return records.map((record) => typeof record === "string" ? record : record?.title)
        .filter((title) => typeof title === "string" && title.trim())
        .map((title) => title.trim());
}

export default function TodoImportExport({ todos, onImport }) {
    async function importFile(event) {
        const [file] = event.target.files;
        if (!file) return;
        try {
            const titles = importedTitles(await file.text(), file.name);
            for (const title of titles) await onImport(title);
        } catch (error) {
            // The parent owns the list's error state; invalid files are surfaced through the console.
            console.error(error);
        } finally {
            event.target.value = "";
        }
    }

    return (
        <section aria-label="Import and export tasks">
            <button type="button" onClick={() => exportFile(todos, "json")}>Export JSON</button>
            <button type="button" onClick={() => exportFile(todos, "csv")}>Export CSV</button>
            <label>
                Import
                <input aria-label="Import" type="file" accept=".json,.csv,application/json,text/csv" onChange={importFile} />
            </label>
        </section>
    );
}
