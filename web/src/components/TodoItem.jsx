export default function TodoItem({ todo, disabled, onToggle, onDelete }) {
    return (
        <li className={todo.dueDate && todo.dueDate < new Date().toISOString().slice(0, 10) ? "overdue" : ""}>
            <label className="todo-title">
                <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                <span>{todo.title}</span>
            </label>
            {todo.dueDate && <span className="todo-due-date">Due: {todo.dueDate}</span>}
            {todo.dueDate && todo.dueDate < new Date().toISOString().slice(0, 10) && <span className="overdue-label">Overdue</span>}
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
