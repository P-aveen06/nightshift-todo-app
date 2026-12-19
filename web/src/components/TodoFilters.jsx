const filters = ["All", "Active", "Done"];

export default function TodoFilters({ selected, onSelect }) {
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
        </div>
    );
}
