import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete, onAddSubtask, onToggleSubtask }) {
    const [title, setTitle] = useState("");
    const subtasks = todo.subtasks ?? [];

    async function submitSubtask(event) {
        event.preventDefault();
        if (await onAddSubtask(title)) setTitle("");
    }

    return (
        <li>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
            </label>
            <button
                type="button"
                aria-label={`Delete ${todo.title}`}
                onClick={onDelete}
                disabled={disabled}
            >
                Delete
            </button>
            <section aria-label={`${todo.title} subtasks`}>
                <span>{subtasks.filter((subtask) => subtask.done).length}/{subtasks.length}</span>
                <ul>
                    {subtasks.map((subtask) => (
                        <li key={subtask.id}>
                            <label>
                                <input type="checkbox" checked={subtask.done} onChange={() => onToggleSubtask(subtask)} disabled={disabled} />
                                <span>{subtask.title}</span>
                            </label>
                        </li>
                    ))}
                </ul>
                <form onSubmit={submitSubtask}>
                    <label htmlFor={`subtask-${todo.id}`}>New subtask</label>
                    <input id={`subtask-${todo.id}`} value={title} onChange={(event) => setTitle(event.target.value)} required disabled={disabled} />
                    <button type="submit" disabled={disabled}>Add subtask</button>
                </form>
            </section>
        </li>
    );
}
