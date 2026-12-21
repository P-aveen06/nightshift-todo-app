export default function TodoItem({ todo, disabled, onToggle, onDelete }) {
    return (
        <li>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
                <span className="priority-badge" aria-hidden="true">{todo.priority ?? "medium"}</span>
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
