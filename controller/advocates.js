const db = require('../db/connection')
const Users = require('../model/Users')
const { listQuery, columns } = require('../utils/query')
const { sendResponse, sendError } = require('../utils/response')

const allowed = { sort: columns('users', ['id', 'name', 'email', 'phone', 'created_at']) }

// Advocates and directors (directors can also lead cases)
module.exports.getList = async function(req, res) {
    const q = listQuery(req.query, allowed)
    const advocates = db.prepare(`SELECT * FROM users WHERE role_id IN (2, 4)${q.order}${q.limit}`).all().map(Users.publicFields)
    const count = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id IN (2, 4)').get().c
    sendResponse(res, advocates, 'Advocates returned successfully', count)
}

module.exports.getAdvocate = async function(req, res) {
    const user = Users.find(req.params.id)
    if (!user) {
        return sendError(res, 'Advocate not found.', null, 404)
    }
    sendResponse(res, Users.publicFields(user), `Advocate "${user.name}" returned successfully`)
}
