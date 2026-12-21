export function validatePostTitle(title) {
    if (typeof title !== "string" || title.trim() === "") {
        return "Title must be a string";
    }
    if (title.length > 120) {
        return "Title must be 120 characters or fewer";
    }
    return null;
}

export function validatePatchTitle(title) {
    if (typeof title !== "string" || title.trim() === "") {
        return "Title must be a non-empty string";
    }
    return null;
}
