const filters = ["All", "Active", "Done"];

export default function TodoFilters({ selected, onSelect, priority, onPrioritySelect }) {
    return (
        <div className="todo-filters" role="group" aria-label="Filter to-dos">
            {filters.map((filter) => (
                <button
                    key={filter}
                    type="button"
                    aria-pressed={selected === filter}
                    onClick={() => onSelect(filter)}
                >
                    {filter}
                </button>
            ))}
            <label htmlFor="priority-filter">Filter by priority</label>
            <select id="priority-filter" value={priority} onChange={(event) => onPrioritySelect(event.target.value)}>
                <option>Any priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
            </select>
        </div>
    );
}
