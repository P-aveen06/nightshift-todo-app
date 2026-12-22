import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import TodoItem from "../../src/components/TodoItem.jsx";

const todo = {
    id: 1,
    title: "Plan the shift",
    done: false,
    subtasks: [
        { id: 7, title: "Check supplies", done: true },
        { id: 8, title: "Review roster", done: false },
    ],
};

afterEach(() => document.body.innerHTML = "");

function renderTodo(item = todo, onNoteChange = vi.fn()) {
    const onSubtaskChange = vi.fn();
    render(<TodoItem todo={item} disabled={false} onToggle={vi.fn()} onDelete={vi.fn()} onSubtaskChange={onSubtaskChange} onNoteChange={onNoteChange} />);
    return { onSubtaskChange, onNoteChange };
}

test("adds, saves, and cancels a note", () => {
    const onNoteChange = vi.fn();
    renderTodo({ ...todo, note: "Existing note" }, onNoteChange);
    expect(screen.getByText("Existing note")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Edit note of ${todo.title}` }));
    const editor = screen.getByRole("textbox", { name: `Note for ${todo.title}` });
    fireEvent.change(editor, { target: { value: "Updated note" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel note" }));
    expect(onNoteChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: `Note for ${todo.title}` })).not.toBeInTheDocument();
    expect(screen.getByText("Existing note")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Edit note of ${todo.title}` }));
    fireEvent.change(screen.getByRole("textbox", { name: `Note for ${todo.title}` }), { target: { value: "Updated note" } });
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(onNoteChange).toHaveBeenCalledWith("Updated note");
});

test("opens the add-note editor for an item without a note", () => {
    renderTodo();
    fireEvent.click(screen.getByRole("button", { name: `Add note to ${todo.title}` }));
    expect(screen.getByRole("textbox", { name: `Note for ${todo.title}` })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save note" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel note" })).toBeInTheDocument();
});

test("expands and collapses subtasks and updates aria-expanded", () => {
    renderTodo();
    const toggle = screen.getByRole("button", { name: `Subtasks for ${todo.title}` });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: `Subtasks for ${todo.title}` })).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: `Subtasks for ${todo.title}` })).not.toBeInTheDocument();
});

test("shows subtask completion progress", () => {
    renderTodo();
    expect(screen.getByText((_, element) => element.tagName === "SPAN" && element.textContent === "1 of 2 done")).toBeInTheDocument();
});

test("checks, renames, and deletes subtasks through the change action", () => {
    const { onSubtaskChange } = renderTodo();
    fireEvent.click(screen.getByRole("button", { name: `Subtasks for ${todo.title}` }));

    fireEvent.click(screen.getByRole("checkbox", { name: "Review roster" }));
    expect(onSubtaskChange).toHaveBeenCalledWith("update", 8, { done: true });

    const rename = screen.getByRole("textbox", { name: "Rename Review roster" });
    fireEvent.change(rename, { target: { value: "Review updated roster" } });
    fireEvent.blur(rename);
    expect(onSubtaskChange).toHaveBeenCalledWith("update", 8, { title: "Review updated roster" });

    fireEvent.click(screen.getByRole("button", { name: "Delete Check supplies" }));
    expect(onSubtaskChange).toHaveBeenCalledWith("delete", 7);
});
