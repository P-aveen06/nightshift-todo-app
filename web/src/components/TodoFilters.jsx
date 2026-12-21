const filters = ["All", "Active", "Done"];

export default function TodoFilters({ selected, onSelect, search, onSearch, sort, onSort }) {
    return (
        <div className="todo-filters">
            <label>
                Search
                <input type="search" aria-label="Search" value={search} onChange={(event) => onSearch(event.target.value)} />
            </label>
            <div role="group" aria-label="Sort by">
                {[ ["created", "Created date"], ["due", "Due date"], ["priority", "Priority"], ["alphabetical", "Alphabetical"] ].map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={sort === value} onClick={() => onSort(value)}>
                        {label}
                    </button>
                ))}
            </div>
            <div role="group" aria-label="Filter to-dos">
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
        </div>
    );
}
