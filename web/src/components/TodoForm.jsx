import { useState } from "react";

export default function TodoForm({ onAdd, disabled }) {
    const [title, setTitle] = useState("");
    const [dueDate, setDueDate] = useState("");

    async function submit(event) {
        event.preventDefault();
        if (await onAdd(title, dueDate)) {
            setTitle("");
            setDueDate("");
        }
    }

    return (
        <form className="todo-form" onSubmit={submit}>
            <label htmlFor="todo-title">New to-do</label>
            <div className="todo-form-row">
                <input
                    id="todo-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    disabled={disabled}
                />
                <label htmlFor="todo-due-date">Due date</label>
                <input
                    id="todo-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    disabled={disabled}
                />
                <button type="submit" disabled={disabled}>Add</button>
            </div>
        </form>
    );
}
