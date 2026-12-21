import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete, onSaveDescription }) {
    const [expanded, setExpanded] = useState(false);
    const [draft, setDraft] = useState(todo.description ?? "");

    async function saveDescription() {
        await onSaveDescription(draft);
    }

    return (
        <li className="todo-item">
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
            </label>
            <div className="todo-actions">
                <button type="button" onClick={() => {
                    setDraft(todo.description ?? "");
                    setExpanded((value) => !value);
                }} aria-expanded={expanded} disabled={disabled}>
                    {expanded ? "Hide description" : "Show description"}
                </button>
                <button
                    type="button"
                    aria-label={`Delete ${todo.title}`}
                    onClick={onDelete}
                    disabled={disabled}
                >
                    Delete
                </button>
            </div>
            {expanded && (
                <div className="todo-description">
                    {todo.description && <p className="todo-description-text">{todo.description}</p>}
                    <label>
                        Description
                        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} disabled={disabled} />
                    </label>
                    <button type="button" onClick={saveDescription} disabled={disabled}>Save description</button>
                </div>
            )}
        </li>
    );
}
