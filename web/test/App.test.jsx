import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "../src/App.jsx";
import * as api from "../src/api.js";

vi.mock("../src/api.js");

const active = { id: 1, title: "Plan the shift", done: false, createdAt: "2026-12-19T00:00:00.000Z" };
const done = { ...active, id: 2, title: "Clock in", done: true };
const draftTitle = "Send the report";

beforeEach(() => {
    vi.resetAllMocks();
    api.listTodos.mockResolvedValue([active, done]);
});

afterEach(cleanup);

test("renders to-dos with their completion state", async () => {
    render(<App />);
    expect(await screen.findByRole("checkbox", { name: active.title })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: done.title })).toBeChecked();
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
    expect(api.createTodo).toHaveBeenCalledWith(todo.title);
    expect(input).toHaveValue("");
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

test("filters between Active, Done and All", async () => {
    render(<App />);
    await screen.findByText(active.title);
    const activeFilter = screen.getByRole("button", { name: "Active" });
    fireEvent.click(activeFilter);
    expect(activeFilter).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(active.title)).toBeInTheDocument();
    expect(screen.queryByText(done.title)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByText(active.title)).not.toBeInTheDocument();
    expect(screen.getByText(done.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

test("exports the current tasks as JSON", async () => {
    render(<App />);
    await screen.findByText(active.title);
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));
    const blob = createUrl.mock.calls[0][0];
    expect(await blob.text()).toBe(JSON.stringify([
        { title: active.title, done: false }, { title: done.title, done: true },
    ], null, 2));
    createUrl.mockRestore();
});

test("exports the current tasks as CSV", async () => {
    render(<App />);
    await screen.findByText(active.title);
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(await createUrl.mock.calls[0][0].text()).toBe(`title,done\n"${active.title}",false\n"${done.title}",true`);
    createUrl.mockRestore();
});

test("imports multiple tasks from JSON", async () => {
    api.createTodo.mockImplementation(async (title) => ({ id: title, title, done: false }));
    api.updateTodo.mockImplementation(async (id) => ({ id, title: id, done: true }));
    render(<App />);
    await screen.findByText(active.title);
    const file = { name: "tasks.json", text: async () => JSON.stringify([
        { title: "Imported one", done: false }, { title: "Imported two", done: true },
    ]) };
    fireEvent.change(screen.getByLabelText("Import"), { target: { files: [file] } });
    expect(await screen.findByText("Imported one")).toBeInTheDocument();
    expect(await screen.findByText("Imported two")).toBeInTheDocument();
    expect(api.createTodo).toHaveBeenCalledTimes(2);
});

test("reports an invalid import", async () => {
    render(<App />);
    await screen.findByText(active.title);
    const file = { name: "tasks.json", text: async () => "not json" };
    fireEvent.change(screen.getByLabelText("Import"), { target: { files: [file] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid JSON");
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
