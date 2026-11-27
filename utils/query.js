// Pagination, sorting, filtering and searching from query params,
// the same params the Angular app sends: pag_size, pag_offset, sort_field, sort_dir, filt_<field>, srch_<field>.
// Only whitelisted columns can be used, so query params never get into SQL as column names.

function listQuery(input, allowed) {
    const where = []
    const params = []

    Object.keys(input).forEach(key => {
        if (key.startsWith('filt_')) {
            const column = allowed.filter && allowed.filter[key.slice(5)]
            if (column) {
                where.push(`${column} = ?`)
                params.push(input[key])
            }
        }
        if (key.startsWith('srch_')) {
            const column = allowed.search && allowed.search[key.slice(5)]
            if (column) {
                where.push(`${column} LIKE ?`)
                params.push(`%${input[key]}%`)
            }
        }
    })

    let order = ''
    const sortColumn = allowed.sort && allowed.sort[input.sort_field]
    if (sortColumn) {
        const dir = String(input.sort_dir).toLowerCase() === 'asc' ? 'ASC' : 'DESC'
        order = ` ORDER BY ${sortColumn} ${dir}`
    }

    let limit = ''
    const size = parseInt(input.pag_size, 10)
    const offset = parseInt(input.pag_offset, 10)
    if (!Number.isNaN(size)) {
        limit = ` LIMIT ${size}`
        if (!Number.isNaN(offset)) {
            limit += ` OFFSET ${offset}`
        }
    } else if (!Number.isNaN(offset)) {
        limit = ` LIMIT -1 OFFSET ${offset}`
    }

    return { where, params, order, limit }
}

// Builds {field: 'table.field'} maps from a list of column names
function columns(table, names) {
    return names.reduce((map, name) => {
        map[name] = `${table}.${name}`
        return map
    }, {})
}

module.exports = { listQuery, columns }
