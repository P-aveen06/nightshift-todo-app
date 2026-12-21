export default function TodoItem({ todo, disabled, onToggle, onDelete, onTagSelect }) {
    return (
        <li>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
            </label>
            {todo.tags?.map((tag) => (
                <button key={tag} type="button" onClick={() => onTagSelect(tag)} disabled={disabled}>{tag}</button>
            ))}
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
