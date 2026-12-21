import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import TodoItem from "../../src/components/TodoItem.jsx";

const todo = { id: 1, title: "Plan the shift", done: false };

function renderItem(disabled = false) {
    const handlers = {
        onToggle: vi.fn(),
        onDelete: vi.fn(),
        onDragStart: vi.fn(),
        onDrop: vi.fn(),
    };
    render(<TodoItem todo={todo} disabled={disabled} {...handlers} />);
    return { item: screen.getAllByRole("listitem").at(-1), handlers };
}

test("is draggable when enabled and not draggable when disabled", () => {
    const { item } = renderItem();
    expect(item).toHaveAttribute("draggable", "true");

    const { item: disabledItem } = renderItem(true);
    expect(disabledItem).toHaveAttribute("draggable", "false");
});

test("forwards drag-start and drop and allows drag-over", () => {
    const { item, handlers } = renderItem();
    const dragStart = new Event("dragstart", { bubbles: true });
    const dragOver = new Event("dragover", { bubbles: true, cancelable: true });
    const drop = new Event("drop", { bubbles: true });

    fireEvent(item, dragStart);
    fireEvent(item, dragOver);
    fireEvent(item, drop);

    expect(handlers.onDragStart).toHaveBeenCalledOnce();
    expect(handlers.onDragStart.mock.calls[0][0].type).toBe("dragstart");
    expect(dragOver.defaultPrevented).toBe(true);
    expect(handlers.onDrop).toHaveBeenCalledOnce();
    expect(handlers.onDrop.mock.calls[0][0].type).toBe("drop");
});
