import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App, { sortTodos } from "../src/App.jsx";
import * as api from "../src/api.js";

vi.mock("../src/api.js");

const active = { id: 1, title: "Plan the shift", done: false, createdAt: "2026-12-19T00:00:00.000Z", category: "Work", subtasks: [] };
const done = { ...active, id: 2, title: "Clock in", done: true };
const draftTitle = "Send the report";

beforeEach(() => {
    vi.resetAllMocks();
    api.listTodos.mockResolvedValue([active, done]);
    api.searchTodos.mockImplementation(async ({ q = "", status = "all", page = 1, pageSize = 10 } = {}) => {
        const all = await api.listTodos();
        const filtered = all.filter((todo) => (!q || todo.title.toLowerCase().includes(q.toLowerCase())) && (status === "all" || todo.done === (status === "done")));
        return { items: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length, page, pageSize, pageCount: Math.ceil(filtered.length / pageSize) };
    });
    api.getTodoCount.mockResolvedValue(2);
    api.listActivity.mockResolvedValue({ items: [], total: 0 });
    api.listProjects.mockResolvedValue([]);
});

afterEach(cleanup);

test.each([
    ["create", { title: "Check supplies" }, "createSubtask", null, "Check supplies"],
    ["update", { title: "Review supplies" }, "updateSubtask", 7, "Review supplies"],
    ["delete", undefined, "deleteSubtask", 7, null],
])("%ss a subtask through the API and refreshes the todo list", async (action, changes, apiMethod, subtaskId, updatedTitle) => {
    const original = { ...active, subtasks: [{ id: 7, title: "Check supplies", done: false }] };
    const refreshed = { ...active, subtasks: updatedTitle ? [{ id: 7, title: updatedTitle, done: false }] : [] };
    api.listTodos.mockResolvedValueOnce([original]).mockResolvedValueOnce([refreshed]);
    api[apiMethod].mockResolvedValue({});
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: `Subtasks for ${active.title}` }));
    if (action === "create") {
        fireEvent.change(screen.getByRole("textbox", { name: `New subtask for ${active.title}` }), { target: { value: changes.title } });
        fireEvent.click(screen.getByRole("button", { name: "Add subtask" }));
    } else if (action === "update") {
        const rename = screen.getByRole("textbox", { name: "Rename Check supplies" });
        fireEvent.change(rename, { target: { value: changes.title } });
        fireEvent.blur(rename);
    } else {
        fireEvent.click(screen.getByRole("button", { name: "Delete Check supplies" }));
    }
    await waitFor(() => expect(api[apiMethod]).toHaveBeenCalled());
    if (action === "create") expect(api[apiMethod]).toHaveBeenCalledWith(active.id, changes.title);
    else if (action === "update") expect(api[apiMethod]).toHaveBeenCalledWith(active.id, subtaskId, changes);
    else expect(api[apiMethod]).toHaveBeenCalledWith(active.id, subtaskId);
    await waitFor(() => expect(api.listTodos).toHaveBeenCalledTimes(2));
    if (updatedTitle) expect(await screen.findByRole("textbox", { name: `Rename ${updatedTitle}` })).toBeInTheDocument();
    else expect(screen.queryByRole("textbox", { name: "Rename Check supplies" })).not.toBeInTheDocument();
});

test("renders activity sentences for each event type", async () => {
    api.listActivity.mockResolvedValue({ items: [
        { id: 1, type: "created", title: "One" },
        { id: 2, type: "renamed", previousTitle: "Two", title: "Two new" },
        { id: 3, type: "completed", title: "Three" },
        { id: 4, type: "reopened", title: "Four" },
        { id: 5, type: "deleted", title: "Five" },
    ], total: 5 });
    render(<App />);
    expect(await screen.findByText("Created “One”")).toBeInTheDocument();
    expect(screen.getByText("Renamed “Two” to “Two new”")).toBeInTheDocument();
    expect(screen.getByText("Completed “Three”")).toBeInTheDocument();
    expect(screen.getByText("Reopened “Four”")).toBeInTheDocument();
    expect(screen.getByText("Deleted “Five”")).toBeInTheDocument();
});

test("refreshes activity after a successful to-do change", async () => {
    api.updateTodo.mockResolvedValue({ ...active, done: true });
    render(<App />);
    await screen.findByText(active.title);
    fireEvent.click(screen.getByRole("checkbox", { name: active.title }));
    await waitFor(() => expect(api.listActivity).toHaveBeenCalledTimes(2));
    expect(api.listActivity).toHaveBeenLastCalledWith({ limit: 20, offset: 0, type: "All" });
});

test("filters activity and reports a refresh failure", async () => {
    api.listActivity.mockResolvedValueOnce({ items: [], total: 0 }).mockRejectedValueOnce(new Error("Activity refresh failed"));
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Activity type"), { target: { value: "completed" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Activity refresh failed");
    expect(api.listActivity).toHaveBeenLastCalledWith({ limit: 20, offset: 0, type: "completed" });
});

test("shows trash actions and restores immediately into the main list and total", async () => {
    const trashed = { ...active, id: 9, title: "Old task" };
    api.listTrash.mockResolvedValue([trashed]);
    api.restoreTodo.mockResolvedValue(trashed);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "Trash (0)" }));
    expect(await screen.findByRole("heading", { name: "Trash (1)" })).toBeInTheDocument();
    const restoreButton = screen.getByRole("button", { name: "Restore" });
    await waitFor(() => expect(restoreButton).toBeEnabled());
    fireEvent.click(restoreButton);
    expect(await screen.findByRole("checkbox", { name: "Old task" })).toBeInTheDocument();
    expect(screen.getByText("Total: 3")).toBeInTheDocument();
    expect(api.restoreTodo).toHaveBeenCalledWith(9);
});

test("confirms before emptying trash", async () => {
    const trashed = { ...active, id: 9, title: "Retired checklist" };
    api.listTrash.mockResolvedValue([trashed]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "Trash (0)" }));
    const emptyButton = await screen.findByRole("button", { name: "Empty trash" });
    expect(await screen.findByText(trashed.title)).toBeInTheDocument();
    await waitFor(() => expect(emptyButton).toBeEnabled());
    fireEvent.click(emptyButton);
    expect(confirm).toHaveBeenCalledWith("Empty trash permanently?");
    expect(api.emptyTrash).not.toHaveBeenCalled();
    expect(screen.getByText(trashed.title)).toBeInTheDocument();
    confirm.mockReturnValue(true);
    fireEvent.click(emptyButton);
    await waitFor(() => expect(api.emptyTrash).toHaveBeenCalledOnce());
    expect(screen.queryByText(trashed.title)).not.toBeInTheDocument();
    confirm.mockRestore();
});

test("permanently deletes an item from the Trash view", async () => {
    const trashed = { ...active, id: 12, title: "Archived inventory" };
    api.listTrash.mockResolvedValue([trashed]);
    api.permanentlyDeleteTodo.mockResolvedValue(undefined);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "Trash (0)" }));
    expect(await screen.findByText(trashed.title)).toBeInTheDocument();
    const deleteButton = screen.getByRole("button", { name: "Delete forever" });
    await waitFor(() => expect(deleteButton).toBeEnabled());
    fireEvent.click(deleteButton);
    await waitFor(() => expect(api.permanentlyDeleteTodo).toHaveBeenCalledWith(12));
    expect(screen.queryByText(trashed.title)).not.toBeInTheDocument();
});

test("shows the activity empty state and loads more entries", async () => {
    api.listActivity.mockResolvedValueOnce({ items: [], total: 0 })
        .mockResolvedValueOnce({ items: [{ id: 1, type: "created", title: "First" }], total: 2 })
        .mockResolvedValueOnce({ items: [{ id: 2, type: "deleted", title: "Second" }], total: 2 });
    render(<App />);
    expect(await screen.findByText("No activity yet.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Activity type"), { target: { value: "created" } });
    expect(await screen.findByText("Created “First”")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Deleted “Second”")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
});

test("manages projects and assigns one to a new to-do", async () => {
    const project = { id: 3, name: "Planning" };
    api.createProject.mockResolvedValue(project);
    api.updateProject.mockResolvedValue({ ...project, name: "Roadmap" });
    api.deleteProject.mockResolvedValue(undefined);
    api.createTodo.mockResolvedValue({ ...active, id: 3, title: "Review plan", projectId: 3 });
    api.listProjects.mockResolvedValue([project]);
    vi.spyOn(window, "prompt").mockReturnValue("Roadmap");
    render(<App />);
    const projectInput = await screen.findByRole("textbox", { name: "Project name" });
    await waitFor(() => expect(projectInput).toBeEnabled());
    fireEvent.change(projectInput, { target: { value: "Planning" } });
    fireEvent.click(screen.getByRole("button", { name: "Add project" }));
    await waitFor(() => expect(api.createProject).toHaveBeenCalledWith("Planning"));
    fireEvent.click(screen.getAllByRole("button", { name: "Rename", exact: true })[0]);
    await waitFor(() => expect(api.updateProject).toHaveBeenCalledWith(3, "Roadmap"));
    fireEvent.click(screen.getAllByRole("button", { name: "Delete", exact: true })[0]);
    await waitFor(() => expect(api.deleteProject).toHaveBeenCalledWith(3));
});

test("assigns and displays a project and filters projects with existing local filters", async () => {
    const project = { id: 7, name: "Planning" };
    const matching = { ...active, id: 10, title: "Alpha plan", projectId: 7, category: "Work" };
    const other = { ...done, id: 11, title: "Zulu plan", projectId: 8, category: "Work" };
    api.listProjects.mockResolvedValue([project, { id: 8, name: "Other" }]);
    api.listTodos.mockResolvedValue([matching, other]);
    api.searchTodos.mockImplementation(async ({ q = "", status = "all" } = {}) => {
        const items = [matching, other].filter((todo) => (!q || todo.title.toLowerCase().includes(q.toLowerCase())) && (status === "all" || todo.done === (status === "done")));
        return { items, total: items.length, activeTotal: 1, page: 1, pageCount: 1 };
    });
    api.createTodo.mockResolvedValue(matching);
    render(<App />);
    await screen.findAllByRole("option", { name: "Planning" });
    const projectSelect = screen.getByLabelText("Project");
    await waitFor(() => expect(projectSelect).toBeEnabled());
    fireEvent.change(projectSelect, { target: { value: "7" } });
    const title = screen.getByRole("textbox", { name: "New to-do" });
    fireEvent.change(title, { target: { value: "Alpha plan" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(api.createTodo).toHaveBeenCalledWith("Alpha plan", undefined, 7));
    fireEvent.change(screen.getByLabelText("Project filter"), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Category filter"), { target: { value: "Work" } });
    fireEvent.click(screen.getByRole("button", { name: "Active" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), { target: { value: "Alpha" } });
    fireEvent.click(screen.getByRole("button", { name: "Alphabetical" }));
    expect(await screen.findByText("Alpha plan")).toBeInTheDocument();
    expect(screen.getByText("Planning", { selector: ".todo-project" })).toBeInTheDocument();
    expect(screen.queryByText("Zulu plan")).not.toBeInTheDocument();
});

test("shows the Nightshift attribution in the footer", async () => {
    render(<App />);
    expect(await screen.findByText("Made by Nightshift.")).toBeInTheDocument();
    expect(await screen.findByText("1 item left")).toBeInTheDocument();
});

test("displays and refreshes the total after adding and deleting a to-do", async () => {
    api.getTodoCount.mockResolvedValueOnce(0).mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const todo = { ...active, title: "Count refresh check" };
    api.createTodo.mockResolvedValue(todo);
    api.deleteTodo.mockResolvedValue(undefined);
    render(<App />);
    expect(await screen.findByText("Total: 0")).toBeInTheDocument();
    const input = screen.getByRole("textbox", { name: "New to-do" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: todo.title } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Total: 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Delete ${todo.title}` }));
    expect(screen.getByText(`Are you sure you want to delete ${todo.title}?`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    expect(await screen.findByText("Total: 0")).toBeInTheDocument();
});

test("removes a deleted to-do before the count refresh completes", async () => {
    api.deleteTodo.mockResolvedValue(undefined);
    render(<App />);

    const item = await screen.findByText(active.title);
    fireEvent.click(screen.getByRole("button", { name: `Delete ${active.title}` }));
    expect(item).toBeInTheDocument();
    expect(screen.getByText(`Are you sure you want to delete ${active.title}?`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

    await waitFor(() => expect(api.deleteTodo).toHaveBeenCalledWith(active.id));
    expect(item).not.toBeInTheDocument();
    expect(screen.getByText(done.title)).toBeInTheDocument();
});

test("requires confirmation before deleting a to-do and styles Delete red", async () => {
    render(<App />);
    const item = await screen.findByText(active.title);
    const deleteButton = screen.getByRole("button", { name: `Delete ${active.title}` });

    expect(deleteButton).toHaveClass("delete-button");
    fireEvent.click(deleteButton);
    expect(screen.getByText(`Are you sure you want to delete ${active.title}?`)).toBeInTheDocument();
    expect(item).toBeInTheDocument();
    expect(api.deleteTodo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(api.deleteTodo).toHaveBeenCalledWith(active.id));
    expect(item).not.toBeInTheDocument();
});

test("keeps a to-do when its delete request fails", async () => {
    api.deleteTodo.mockRejectedValue(new Error("Delete request failed"));
    render(<App />);

    const item = await screen.findByText(active.title);
    fireEvent.click(screen.getByRole("button", { name: `Delete ${active.title}` }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Delete request failed");
    expect(item).toBeInTheDocument();
});

test("shows the failure message when the todo count request fails", async () => {
    api.getTodoCount.mockRejectedValueOnce(new Error("Count request failed"));
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Count request failed");
});

test("renders to-dos with their completion state", async () => {
    render(<App />);
    expect(await screen.findByRole("checkbox", { name: active.title })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: done.title })).toBeChecked();
});

test("shows and updates the title character counter", async () => {
    render(<App />);
    const input = screen.getByRole("textbox", { name: "New to-do" });
    await waitFor(() => expect(input).toBeEnabled());
    expect(screen.getByText("0/120")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "A" } });
    expect(screen.getByText("1/120")).toBeInTheDocument();
});

test("renders HTML markup in a to-do title as literal text", async () => {
    const title = "<b>bold</b>";
    api.createTodo.mockResolvedValue({ ...active, id: 3, title });
    render(<App />);
    const input = screen.getByRole("textbox", { name: "New to-do" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: title } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    const checkbox = await screen.findByRole("checkbox", { name: title });
    expect(checkbox).toBeInTheDocument();
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.queryByText("bold", { selector: "b" })).not.toBeInTheDocument();
});

test("adds a to-do and clears the form", async () => {
    const todo = { ...active, id: 3, title: draftTitle };
    api.createTodo.mockResolvedValue(todo);
    render(<App />);
    const input = screen.getByRole("textbox", { name: "New to-do" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: todo.title } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("checkbox", { name: todo.title })).not.toBeChecked();
    expect(api.createTodo).toHaveBeenCalledWith(todo.title, undefined);
    expect(input).toHaveValue("");
});

test("submits the selected category and filters categorized todos", async () => {
    const work = { ...active, category: "Work" };
    const home = { ...done, category: "Home" };
    api.listTodos.mockResolvedValue([work, home]);
    api.createTodo.mockResolvedValue({ ...active, id: 3, title: "New task", category: "Other" });
    render(<App />);
    await screen.findByText(active.title);
    expect(screen.getAllByText("Work").length).toBeGreaterThan(0);
    const category = screen.getByLabelText("Category");
    fireEvent.change(category, { target: { value: "Other" } });
    const input = screen.getByRole("textbox", { name: "New to-do" });
    fireEvent.change(input, { target: { value: "New task" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(api.createTodo).toHaveBeenCalledWith("New task", "Other"));
    const filter = screen.getByLabelText("Category filter");
    fireEvent.change(filter, { target: { value: "Home" } });
    expect(screen.getByText(home.title)).toBeInTheDocument();
    expect(screen.queryByText(work.title)).not.toBeInTheDocument();
    expect(screen.getAllByRole("option", { name: "Work" })).toHaveLength(2);
    expect(screen.getAllByRole("option", { name: "Home" })).toHaveLength(2);
    expect(screen.getAllByRole("option", { name: "Other" })).toHaveLength(2);
});

test("toggles a to-do", async () => {
    api.updateTodo.mockResolvedValue({ ...active, done: true });
    render(<App />);
    const checkbox = await screen.findByRole("checkbox", { name: active.title });
    await waitFor(() => expect(checkbox).toBeEnabled());
    fireEvent.click(checkbox);
    await waitFor(() => expect(checkbox).toBeChecked());
    expect(api.updateTodo).toHaveBeenCalledWith(active.id, { done: true });
});

test("marks all to-dos done and updates the footer count", async () => {
    const secondActive = { ...active, id: 3, title: "Review notes" };
    api.listTodos.mockResolvedValue([{ ...active }, secondActive]);
    api.updateTodo.mockImplementation(async (id) => ({
        ...(id === active.id ? active : secondActive),
        done: true,
    }));
    render(<App />);

    await screen.findByText("Review notes");
    fireEvent.click(screen.getByRole("button", { name: "Mark all done" }));

    await waitFor(() => expect(screen.getByText("0 items left")).toBeInTheDocument());
    expect(screen.getByRole("checkbox", { name: active.title })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Review notes" })).toBeChecked();
    expect(api.updateTodo).toHaveBeenCalledWith(active.id, { done: true });
    expect(api.updateTodo).toHaveBeenCalledWith(3, { done: true });
});

test("clears completed to-dos", async () => {
    api.clearCompletedTodos.mockResolvedValue({ success: true });
    render(<App />);
    await screen.findByText(active.title);
    fireEvent.click(screen.getByRole("button", { name: "Clear completed" }));
    await waitFor(() => expect(api.clearCompletedTodos).toHaveBeenCalled());
    expect(screen.getByText(active.title)).toBeInTheDocument();
    expect(screen.queryByText(done.title)).not.toBeInTheDocument();
});

test("filters between Active, Done and All", async () => {
    render(<App />);
    await screen.findByText(active.title);
    const activeFilter = screen.getByRole("button", { name: "Active" });
    fireEvent.click(activeFilter);
    expect(activeFilter).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(api.searchTodos).toHaveBeenLastCalledWith(expect.objectContaining({ status: "active" })));
    expect(screen.getByText(active.title)).toBeInTheDocument();
    expect(screen.queryByText(done.title)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByText(active.title)).not.toBeInTheDocument());
    expect(screen.getByText(done.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
});

test("searches to-dos by title and notes", async () => {
    api.listTodos.mockResolvedValue([
        { ...active, title: "Prepare rota", notes: "Call the manager" },
        { ...done, title: "Order supplies", notes: "Review stock" },
    ]);
    render(<App />);
    await screen.findByText("Prepare rota");
    const search = screen.getByRole("searchbox", { name: "Search" });
    fireEvent.change(search, { target: { value: "prepare" } });
    await waitFor(() => expect(screen.queryByText("Order supplies")).not.toBeInTheDocument());
    expect(screen.getByText("Prepare rota")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "supplies" } });
    await waitFor(() => expect(screen.queryByText("Prepare rota")).not.toBeInTheDocument());
    expect(screen.getByText("Order supplies")).toBeInTheDocument();
});

test("sorts by created date and alphabetical order", async () => {
    api.listTodos.mockResolvedValue([
        { id: 1, title: "Zulu", done: false, createdAt: "2025-01-01", dueDate: "2025-03-01", priority: "low" },
        { id: 2, title: "Alpha", done: false, createdAt: "2025-02-01", dueDate: "2025-02-01", priority: "high" },
    ]);
    render(<App />);
    await screen.findByText("Zulu");
    await waitFor(() => expect(api.searchTodos).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "created" })));
    fireEvent.click(screen.getByRole("button", { name: "Alphabetical" }));
    await waitFor(() => expect(api.searchTodos).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "alphabetical" })));
});

test("shows an error when search rejects", async () => {
    api.searchTodos.mockRejectedValueOnce(new Error("Search request failed"));
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Search request failed");
});

test("a late older search reply cannot replace newer results", async () => {
    let resolveOld;
    let resolveNew;
    api.searchTodos.mockImplementation(({ q }) => new Promise((resolve) => {
        if (q === "old") resolveOld = resolve;
        else if (q === "new") resolveNew = resolve;
        else resolve({ items: [active], total: 2, activeTotal: 1, page: 1, pageCount: 1 });
    }));
    render(<App />);
    const search = screen.getByRole("searchbox", { name: "Search" });
    fireEvent.change(search, { target: { value: "old" } });
    await waitFor(() => expect(resolveOld).toBeDefined(), { timeout: 1000 });
    fireEvent.change(search, { target: { value: "new" } });
    await waitFor(() => expect(resolveNew).toBeDefined(), { timeout: 1000 });
    resolveNew({ items: [{ ...active, title: "New result" }], total: 1, activeTotal: 1, page: 1, pageCount: 1 });
    expect(await screen.findByText("New result")).toBeInTheDocument();
    resolveOld({ items: [{ ...active, title: "Old result" }], total: 1, activeTotal: 1, page: 1, pageCount: 1 });
    await waitFor(() => expect(screen.queryByText("Old result")).not.toBeInTheDocument());
    expect(screen.getByText("New result")).toBeInTheDocument();
});

test("deleting the only item on a later page returns to the previous page", async () => {
    const items = Array.from({ length: 11 }, (_, index) => ({ ...active, id: index + 1, title: `Task ${index + 1}` }));
    api.listTodos.mockResolvedValue(items);
    api.searchTodos.mockImplementation(async ({ page, pageSize }) => ({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, activeTotal: items.length, page, pageSize, pageCount: Math.ceil(items.length / pageSize) }));
    api.deleteTodo.mockImplementation(async (id) => {
        const index = items.findIndex((item) => item.id === id);
        if (index >= 0) items.splice(index, 1);
    });
    render(<App />);
    await screen.findByText("Task 1");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const final = await screen.findByText("Task 11");
    fireEvent.click(screen.getByRole("button", { name: "Delete Task 11" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(screen.getByText("Page 1 of 1")).toBeInTheDocument());
    expect(final).not.toBeInTheDocument();
});

test("an unsupported sort value preserves the input order", () => {
    const todos = [{ title: "Zulu" }, { title: "Alpha" }];
    expect(sortTodos(todos, "unsupported")).toEqual(todos);
});

test("shows a failed add and keeps the draft", async () => {
    api.createTodo.mockRejectedValue(new Error("Request failed"));
    render(<App />);
    const input = screen.getByRole("textbox", { name: "New to-do" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: draftTitle } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Request failed");
    expect(input).toHaveValue(draftTitle);
});
