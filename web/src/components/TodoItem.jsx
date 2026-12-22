import { useState } from "react";

export default function TodoItem({ todo, disabled, onToggle, onDelete, onCopy, onSubtaskChange, onNoteChange }) {
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [draft, setDraft] = useState("");
    const [editingNote, setEditingNote] = useState(false);
    const [noteDraft, setNoteDraft] = useState(todo.note || "");

    function saveNote(event) {
        event.preventDefault();
        onNoteChange(noteDraft);
        setEditingNote(false);
    }

    return (
        <li>
            <div className="todo-main">
                <label className="todo-title">
                    <input type="checkbox" checked={todo.done} onChange={onToggle} disabled={disabled} />
                    <span>{todo.title}</span>
                </label>
                {todo.note && <p className="todo-note">{todo.note}</p>}
            </div>
            {editingNote ? <form className="note-editor" onSubmit={saveNote}>
                <label>Note for {todo.title}<textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} disabled={disabled} /></label>
                <button type="submit" disabled={disabled}>Save note</button>
                <button type="button" disabled={disabled} onClick={() => { setNoteDraft(todo.note || ""); setEditingNote(false); }}>Cancel note</button>
            </form> : <button type="button" disabled={disabled} onClick={() => { setNoteDraft(todo.note || ""); setEditingNote(true); }}>{todo.note ? `Edit note of ${todo.title}` : `Add note to ${todo.title}`}</button>}
            <button type="button" aria-expanded={expanded} aria-label={`Subtasks for ${todo.title}`} onClick={() => setExpanded((value) => !value)} disabled={disabled}>Subtasks</button>
            {todo.subtasks?.length > 0 && <span>{todo.subtasks.filter((item) => item.done).length} of {todo.subtasks.length} done</span>}
            {expanded && <section aria-label={`Subtasks for ${todo.title}`}>
                {(todo.subtasks || []).map((subtask) => <div key={subtask.id}>
                    <input type="checkbox" aria-label={subtask.title} checked={subtask.done} disabled={disabled} onChange={(event) => onSubtaskChange("update", subtask.id, { done: event.target.checked })} />
                    <input aria-label={`Rename ${subtask.title}`} defaultValue={subtask.title} disabled={disabled} onBlur={(event) => { if (event.target.value !== subtask.title) onSubtaskChange("update", subtask.id, { title: event.target.value }); }} />
                    <button type="button" aria-label={`Delete ${subtask.title}`} disabled={disabled} onClick={() => onSubtaskChange("delete", subtask.id)}>Delete</button>
                </div>)}
                <form onSubmit={(event) => { event.preventDefault(); if (draft.trim()) { onSubtaskChange("create", null, { title: draft }); setDraft(""); } }}>
                    <input aria-label={`New subtask for ${todo.title}`} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={disabled} />
                    <button type="submit" disabled={disabled}>Add subtask</button>
                </form>
            </section>}
            {todo.category && <span className="todo-category">{todo.category}</span>}
            <button type="button" onClick={onCopy} disabled={disabled}>Copy {todo.title}</button>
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
