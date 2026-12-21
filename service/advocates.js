const db = require('../db/connection')
const Users = require('../model/Users')
const { listQuery, columns } = require('../utils/query')
const { NotFoundError } = require('../utils/errors')

const allowed = { sort: columns('users', ['id', 'name', 'email', 'phone', 'created_at']) }

// Advocates and directors (directors can also lead cases)
function getList(query) {
    const q = listQuery(query, allowed)
    const items = db.prepare(`SELECT * FROM users WHERE role_id IN (2, 4)${q.order}${q.limit}`).all().map(Users.publicFields)
    const count = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id IN (2, 4)').get().c

    return { items, count }
}

function getAdvocate(id) {
    const user = Users.find(id)
    if (!user) {
        throw new NotFoundError('Advocate not found.')
    }
    return Users.publicFields(user)
}

module.exports = { getList, getAdvocate }
