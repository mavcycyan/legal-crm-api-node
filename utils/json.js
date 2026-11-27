// Array-like columns are kept as JSON text in SQLite

function toJson(value) {
    if (value === undefined || value === null || value === '') {
        return null
    }
    return JSON.stringify(value)
}

function fromJson(value) {
    if (value === null || value === undefined || value === '') {
        return null
    }
    try {
        return JSON.parse(value)
    } catch (e) {
        return null
    }
}

// The form sends selected people as [{id, description}]; we store only ids
function idsFrom(list) {
    if (!Array.isArray(list)) {
        return null
    }
    return list.map(item => (item && typeof item === 'object') ? item.id : item)
}

module.exports = { toJson, fromJson, idsFrom }

// Returns a copy of a DB row with JSON text columns turned back into arrays/objects
module.exports.withJson = function (row, cols) {
    if (!row) {
        return row
    }
    const copy = { ...row }
    cols.forEach(col => {
        if (col in copy) {
            copy[col] = fromJson(copy[col])
        }
    })
    return copy
}
