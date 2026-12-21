import { useState } from "react";

export default function TodoForm({ onAdd, disabled }) {
    const [title, setTitle] = useState("");
    const [priority, setPriority] = useState("low");

    async function submit(event) {
        event.preventDefault();
        if (await onAdd(title, priority)) {
            setTitle("");
            setPriority("low");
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
                <label htmlFor="todo-priority">Priority</label>
                <select id="todo-priority" value={priority} onChange={(event) => setPriority(event.target.value)} disabled={disabled}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                </select>
                <button type="submit" disabled={disabled}>Add</button>
            </div>
        </form>
    );
}
