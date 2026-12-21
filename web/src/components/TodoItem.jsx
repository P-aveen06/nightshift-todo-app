import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete, onSave }) {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(todo.title);

    function startEditing() {
        setTitle(todo.title);
        setEditing(true);
    }

    async function save() {
        if (await onSave(title)) {
            setEditing(false);
        }
    }

    function cancel() {
        setTitle(todo.title);
        setEditing(false);
    }

    return (
        <li>
            {editing ? (
                <>
                    <input
                        type="text"
                        aria-label="Edit to-do title"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        disabled={disabled}
                    />
                    <button type="button" onClick={save} disabled={disabled}>Save</button>
                    <button type="button" onClick={cancel} disabled={disabled}>Cancel</button>
                </>
            ) : (
                <>
                    <label className="todo-title">
                        <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                        <span>{todo.title}</span>
                    </label>
                    <button type="button" onClick={startEditing} disabled={disabled}>Edit</button>
                </>
            )}
            <button
                type="button"
                aria-label={`Delete ${todo.title}`}
                onClick={onDelete}
                disabled={disabled}
            >
                Delete
            </button>
        </li>
    );
}
