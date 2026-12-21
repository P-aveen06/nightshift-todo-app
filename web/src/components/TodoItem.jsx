import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete, onSaveTitle }) {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(todo.title);

    async function saveTitle() {
        if (await onSaveTitle(title)) {
            setEditing(false);
        }
    }

    return (
        <li>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                {editing ? (
                    <input
                        aria-label={`Edit ${todo.title}`}
                        value={title}
                        disabled={disabled}
                        onChange={(event) => setTitle(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                saveTitle().catch(() => {});
                            } else if (event.key === "Escape") {
                                setTitle(todo.title);
                                setEditing(false);
                            }
                        }}
                    />
                ) : (
                    <span onDoubleClick={() => {
                        setTitle(todo.title);
                        setEditing(true);
                    }}>{todo.title}</span>
                )}
            </label>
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
