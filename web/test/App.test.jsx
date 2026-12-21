import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "../src/App.jsx";
import * as api from "../src/api.js";

vi.mock("../src/api.js");

const active = { id: 1, title: "Plan the shift", position: 0, done: false, createdAt: "2026-12-19T00:00:00.000Z" };
const done = { ...active, id: 2, title: "Clock in", position: 1, done: true };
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

test("dragging a to-do updates the visible list order and persisted positions", async () => {
    api.updateTodo.mockImplementation(async (id, changes) => ({ ...[active, done].find((todo) => todo.id === id), ...changes }));
    render(<App />);
    await screen.findByText(active.title);
    const items = screen.getAllByRole("listitem");
    const dataTransfer = { setData: vi.fn(), getData: vi.fn(() => String(active.id)) };
    fireEvent.dragStart(items[0], { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("text/plain", String(active.id));
    fireEvent.drop(items[1], { dataTransfer });
    await waitFor(() => {
        expect(screen.getAllByRole("listitem")[0]).toHaveTextContent(done.title);
        expect(screen.getAllByRole("listitem")[1]).toHaveTextContent(active.title);
    });
    expect(api.updateTodo).toHaveBeenCalledWith(active.id, { position: 1 });
    expect(api.updateTodo).toHaveBeenCalledWith(done.id, { position: 0 });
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
