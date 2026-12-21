import { useState } from "react";

export default function TodoForm({ onAdd, disabled }) {
    const [title, setTitle] = useState("");

    async function submit(event) {
        event.preventDefault();
        if (await onAdd(title.trim())) {
            setTitle("");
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
                <button type="submit" disabled={disabled}>Add</button>
            </div>
            <span>{title.length}/120</span>
        </form>
    );
}
