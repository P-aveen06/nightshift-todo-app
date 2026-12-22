import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete }) {
    const [confirmingDelete, setConfirmingDelete] = useState(false);

    return (
        <li>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
            </label>
            {todo.category && <span className="todo-category">{todo.category}</span>}
            <button
                type="button"
                className="delete-button"
                aria-label={`Delete ${todo.title}`}
                onClick={() => setConfirmingDelete(true)}
                disabled={disabled}
            >
                Delete
            </button>
            {confirmingDelete && (
                <span className="delete-confirmation">
                    <span>Are you sure you want to delete {todo.title}?</span>
                    <button type="button" onClick={onDelete} disabled={disabled}>Confirm delete</button>
                    <button type="button" onClick={() => setConfirmingDelete(false)} disabled={disabled}>Cancel</button>
                </span>
            )}
        </li>
    );
}
