import { useState } from "react";

export default function TodoForm({ onAdd, disabled }) {
    const [title, setTitle] = useState("");
    const [tagText, setTagText] = useState("");

    async function submit(event) {
        event.preventDefault();
        const tags = tagText.split(",").map((tag) => tag.trim()).filter(Boolean);
        if (await onAdd(title, tags)) {
            setTitle("");
            setTagText("");
        }
    }

    return (
        <form className="todo-form" onSubmit={submit}>
            <label htmlFor="todo-title">New to-do</label>
            <label htmlFor="todo-tags">Tags</label>
            <div className="todo-form-row">
                <input
                    id="todo-tags"
                    value={tagText}
                    onChange={(event) => setTagText(event.target.value)}
                    disabled={disabled}
                />
            </div>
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
        </form>
    );
}
