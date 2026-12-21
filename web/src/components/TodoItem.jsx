export default function TodoItem({ todo, disabled, onToggle, onDelete, onDragStart, onDrop }) {
    return (
        <li draggable={!disabled} onDragStart={onDragStart} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            onDrop?.(event);
        }}>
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
        </li>
    );
}
