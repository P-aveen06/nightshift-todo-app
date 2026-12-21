import "@testing-library/jest-dom/vitest";
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import TodoItem from "../src/components/TodoItem.jsx";

const todo = { id: 1, title: "Plan the shift", done: false };

afterEach(cleanup);

function renderItem(disabled = false) {
    const handlers = {
        onToggle: vi.fn(),
        onDelete: vi.fn(),
        onDragStart: vi.fn(),
        onDrop: vi.fn(),
    };
    render(<TodoItem todo={todo} disabled={disabled} {...handlers} />);
    return { handlers, item: screen.getByRole("listitem") };
}

test("enables dragging when the item is not disabled", () => {
    const { item } = renderItem();
    expect(item).toHaveAttribute("draggable", "true");
});

test("disables dragging when the item is disabled", () => {
    const { item } = renderItem(true);
    expect(item).toHaveAttribute("draggable", "false");
});

test("drag start invokes its handler", () => {
    const { item, handlers } = renderItem();
    fireEvent.dragStart(item);
    expect(handlers.onDragStart).toHaveBeenCalledOnce();
});

test("drag over prevents the default action", () => {
    const { item } = renderItem();
    const event = createEvent.dragOver(item);
    const preventDefault = vi.spyOn(event, "preventDefault");
    fireEvent(item, event);
    expect(preventDefault).toHaveBeenCalledOnce();
});

test("drop prevents navigation and invokes its handler", () => {
    const { item, handlers } = renderItem();
    const event = createEvent.drop(item);
    const preventDefault = vi.spyOn(event, "preventDefault");
    fireEvent(item, event);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(handlers.onDrop).toHaveBeenCalledOnce();
});
