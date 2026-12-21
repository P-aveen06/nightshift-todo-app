import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import TodoItem from "../src/components/TodoItem.jsx";

afterEach(cleanup);

test("description is hidden until expanded", () => {
    render(<TodoItem todo={{ id: 1, title: "Plan", done: false, description: "Notes here" }} onSaveDescription={vi.fn()} />);
    expect(screen.queryByText("Notes here")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show description" }));
    expect(screen.getByText("Notes here", { selector: "p" })).toBeInTheDocument();
});

test("description can be edited and saved", () => {
    const onSaveDescription = vi.fn().mockResolvedValue(true);
    render(<TodoItem todo={{ id: 1, title: "Plan", done: false, description: "" }} onSaveDescription={onSaveDescription} />);
    fireEvent.click(screen.getByRole("button", { name: "Show description" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "First draft\nReview notes" } });
    fireEvent.click(screen.getByRole("button", { name: "Save description" }));
    expect(onSaveDescription).toHaveBeenCalledWith("First draft\nReview notes");
});
