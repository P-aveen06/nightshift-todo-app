export default function TodoSearch({ query, onQueryChange }) {
    return (
        <div className="todo-search">
            <label htmlFor="todo-search">Search by title</label>
            <input
                id="todo-search"
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
            />
        </div>
    );
}
