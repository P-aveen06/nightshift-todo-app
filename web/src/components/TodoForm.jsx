import { useState } from "react";

export default function TodoForm({ onAdd, disabled, projects = [] }) {
    const [title, setTitle] = useState("");
    const [category, setCategory] = useState("");
    const [projectId, setProjectId] = useState("");

    async function submit(event) {
        event.preventDefault();
        if (await onAdd(title, category || undefined, projectId ? Number(projectId) : null)) {
            setTitle("");
            setCategory("");
        }
    }

    return (
        <form className="todo-form" onSubmit={submit}>
            <label htmlFor="todo-title">New to-do</label>
            <label htmlFor="todo-category">Category</label>
            <select id="todo-category" value={category} onChange={(event) => setCategory(event.target.value)} disabled={disabled}>
                <option value="">No category</option>
                <option value="Work">Work</option>
                <option value="Home">Home</option>
                <option value="Other">Other</option>
            </select>
            <label htmlFor="todo-project">Project</label>
            <select id="todo-project" aria-label="Project" value={projectId} onChange={(event) => setProjectId(event.target.value)} disabled={disabled}>
                <option value="">No project</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
            <div className="todo-form-row">
                <input
                    id="todo-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    disabled={disabled}
                />
                <button type="submit" disabled={disabled}>Add</button>
            </div>
            <span>{title.length}/120</span>
        </form>
    );
}
