const filters = ["All", "Active", "Done"];

export default function TodoFilters({ selected, onSelect, search, onSearch, sort, onSort }) {
    return (
        <div className="todo-filters">
            <label>
                Search
                <input type="search" aria-label="Search" value={search} onChange={(event) => onSearch(event.target.value)} />
            </label>
            <label>
                Sort by
                <select aria-label="Sort by" value={sort} onChange={(event) => onSort(event.target.value)}>
                    <option value="created">Created date</option>
                    <option value="due">Due date</option>
                    <option value="priority">Priority</option>
                    <option value="alphabetical">Alphabetical</option>
                </select>
            </label>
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
