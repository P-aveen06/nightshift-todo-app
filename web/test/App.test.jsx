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

test("double-clicking a title opens an inline editor", async () => {
    render(<App />);
    fireEvent.doubleClick(await screen.findByText(active.title));
    expect(screen.getByRole("textbox", { name: `Edit ${active.title}` })).toHaveValue(active.title);
});

test("saves an inline title with Enter", async () => {
    const updated = { ...active, title: "Updated plan" };
    api.updateTodo.mockResolvedValue(updated);
    render(<App />);
    fireEvent.doubleClick(await screen.findByText(active.title));
    const input = screen.getByRole("textbox", { name: `Edit ${active.title}` });
    fireEvent.change(input, { target: { value: updated.title } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText(updated.title)).toBeInTheDocument();
    expect(api.updateTodo).toHaveBeenCalledWith(active.id, { title: updated.title });
});

test("shows an error when saving an inline title fails", async () => {
    api.updateTodo.mockRejectedValue(new Error("Request failed"));
    render(<App />);
    fireEvent.doubleClick(await screen.findByText(active.title));
    const input = screen.getByRole("textbox", { name: `Edit ${active.title}` });
    fireEvent.change(input, { target: { value: "Updated plan" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Request failed");
    expect(api.updateTodo).toHaveBeenCalledWith(active.id, { title: "Updated plan" });
});

test("cancels an inline title edit with Escape", async () => {
    render(<App />);
    fireEvent.doubleClick(await screen.findByText(active.title));
    const input = screen.getByRole("textbox", { name: `Edit ${active.title}` });
    fireEvent.change(input, { target: { value: "Discard this" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByText(active.title)).toBeInTheDocument();
    expect(screen.queryByText("Discard this")).not.toBeInTheDocument();
    expect(api.updateTodo).not.toHaveBeenCalled();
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
