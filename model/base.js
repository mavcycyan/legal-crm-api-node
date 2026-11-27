const db = require('../db/connection')
const { now } = require('../utils/dates')

// Basic CRUD for a table. `fillable` works like Eloquent's $fillable:
// only these columns can be written from request data.
module.exports = function makeModel(table, fillable) {
    const pick = data => {
        const row = {}
        fillable.forEach(column => {
            if (data[column] !== undefined) {
                row[column] = data[column]
            }
        })
        return row
    }

    return {
        table,

        find(id) {
            return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id)
        },

        create(data) {
            const row = { ...pick(data), created_at: now(), updated_at: now() }
            const cols = Object.keys(row)
            const info = db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
                .run(...cols.map(c => row[c]))
            return this.find(info.lastInsertRowid)
        },

        update(id, data) {
            const row = { ...pick(data), updated_at: now() }
            const cols = Object.keys(row)
            db.prepare(`UPDATE ${table} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ?`)
                .run(...cols.map(c => row[c]), id)
            return this.find(id)
        },

        remove(id) {
            return db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id)
        }
    }
}
